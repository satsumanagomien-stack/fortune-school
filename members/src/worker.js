// 星札クロスリーディング講座 受講者専用サイト
//
// 同じコードを2つの Worker で動かします（設定ファイルだけが違います）。
//   astro-trial  … 体験コースだけ見られる（AREA = "trial"）
//   astro-course … 本講座のすべてが見られる（AREA = "course"）
//
// ログインは Cloudflare Access（メールに届く確認コード）が担当します。
// この Worker は、Access を通った正しいリクエストかどうかを署名で確かめてから
// ページを返します。設定（TEAM_DOMAIN / POLICY_AUD）が未入力のときは、
// 安全のため誰にもページを見せません。
//
// 動画は Cloudflare Stream に置き、再生のたびに1時間で切れる「署名付きURL」を
// 発行します。ダウンロード用の許可は付けないので、動画ファイルは保存できません。

const TRIAL_PATHS = ["/trial/", "/assets/", "/cards/"];

// プラン：本講座のログインは1つ（Access の「受講者（本講座）」）のまま、
// スタンダード・プロの人だけ、Worker の変数に書いたメールアドレスの一覧で見分けます。
//   STANDARD_EMAILS … スタンダードの人（カンマか改行で区切る）
//   PRO_EMAILS      … プロフェッショナルの人
// どちらにも無い人はベーシックとして扱います。
const RANK = { trial: 0, basic: 1, standard: 2, pro: 3 };
const PLAN_PATHS = [["/course/hoko", "standard"]]; // 補講動画のページ

function planOf(email, env, area) {
  if (area !== "course") return "trial";
  const e = String(email).trim().toLowerCase();
  const has = (v) => String(v || "").toLowerCase().split(/[\s,、;]+/).includes(e);
  if (has(env.PRO_EMAILS)) return "pro";
  if (has(env.STANDARD_EMAILS)) return "standard";
  return "basic";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const email = await verifyAccess(request, env);
    if (!email) return page(403, "ログインが必要です", "このページは受講者専用です。案内メールに記載のURLから、登録したメールアドレスでログインしてください。");

    const area = env.AREA === "course" ? "course" : "trial";
    const path = url.pathname;
    const plan = planOf(email, env, area);

    if (path === "/") return Response.redirect(new URL(area === "course" ? "/course/" : "/trial/", url), 302);
    if (path === "/api/video") return video(url, env, area, email, plan);
    if (path === "/api/me") return json({ email, area, plan });

    if (area === "trial" && !TRIAL_PATHS.some((p) => path.startsWith(p)) && path !== "/trial") {
      return Response.redirect(new URL("/trial/", url), 302);
    }
    const need = PLAN_PATHS.find(([p]) => path.startsWith(p));
    if (need && RANK[plan] < RANK[need[1]]) {
      return page(403, "このページはご利用のプランに含まれていません", "補講動画は、スタンダード・プロフェッショナルの方向けのページです。プランについてのご質問は、案内メールの連絡先までお問い合わせください。<br><a href=\"/course/\">目次に戻る</a>");
    }

    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    out.headers.set("Referrer-Policy", "same-origin");
    if ((out.headers.get("Content-Type") || "").includes("text/html")) out.headers.set("Cache-Control", "private, no-store");
    return out;
  },
};

// ---- 動画 ----------------------------------------------------------------
const protectedIds = new Set();

async function video(url, env, area, email, plan) {
  const key = url.searchParams.get("l") || "";
  const cfgRes = await env.ASSETS.fetch(new Request(new URL("/assets/videos.json", url)));
  if (!cfgRes.ok) return json({ status: "error" }, 500);
  const cfg = await cfgRes.json();
  const item = cfg.lessons && cfg.lessons[key];
  if (!item) return json({ status: "notfound" }, 404);
  if (area === "trial" && item.area !== "trial") return json({ status: "forbidden" }, 403);
  if (item.plan && !(RANK[plan] >= RANK[item.plan])) return json({ status: "forbidden" }, 403);
  if (item.slot) {
    // 補講：hoko_start から毎月1日・15日に1本ずつ公開（日本時間0時）
    const from = slotDate(cfg.hoko_start, item.slot);
    if (!from) return json({ status: "pending" });
    if (Date.now() < from.at) return json({ status: "scheduled", from: from.day });
  }
  if (!item.id) return json({ status: "pending" });
  if (!/^[a-f0-9]{32}$/.test(item.id) || !/^[a-z0-9]+$/.test(cfg.customer || "")) return json({ status: "config" }, 500);
  if (!env.STREAM) return json({ status: "pending" });

  // 念のため、動画を「署名付きURLでしか再生できない」設定にそろえる
  if (!protectedIds.has(item.id)) {
    await env.STREAM.video(item.id).update({ requireSignedURLs: true });
    protectedIds.add(item.id);
  }
  const token = await env.STREAM.video(item.id).generateToken();
  return json({ status: "ok", src: `https://customer-${cfg.customer}.cloudflarestream.com/${token}/iframe`, email });
}

function slotDate(start, slot) {
  const m = /^(\d{4})-(\d{2})-(01|15)$/.exec(String(start || ""));
  if (!m) return null;
  const n = (m[3] === "15" ? 1 : 0) + (slot - 1);
  const d = new Date(Date.UTC(+m[1], +m[2] - 1 + Math.floor(n / 2), n % 2 ? 15 : 1));
  return { at: d.getTime() - 9 * 3600e3, day: d.toISOString().slice(0, 10) };
}

// ---- Cloudflare Access の署名確認 -----------------------------------------
let certCache = { at: 0, keys: [] };

async function verifyAccess(request, env) {
  const team = (env.TEAM_DOMAIN || "").replace(/\/+$/, "");
  const aud = env.POLICY_AUD || "";
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!team || !aud || !token) return null;
  try {
    const [h, p, s] = token.split(".");
    const head = JSON.parse(text(b64(h)));
    const body = JSON.parse(text(b64(p)));
    if (head.alg !== "RS256") return null;

    if (Date.now() - certCache.at > 3600e3 || !certCache.keys.some((k) => k.kid === head.kid)) {
      const r = await fetch(`${team}/cdn-cgi/access/certs`);
      certCache = { at: Date.now(), keys: (await r.json()).keys || [] };
    }
    const jwk = certCache.keys.find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;

    const now = Math.floor(Date.now() / 1000);
    if (typeof body.exp !== "number" || body.exp < now) return null;
    if (body.iss !== team) return null;
    const auds = Array.isArray(body.aud) ? body.aud : [body.aud];
    if (!auds.includes(aud)) return null;
    return body.email || "member";
  } catch {
    return null;
  }
}

function b64(s) {
  const t = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  return Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
}
const text = (u8) => new TextDecoder().decode(u8);

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

function page(status, title, msg) {
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font-family:sans-serif;max-width:560px;margin:80px auto;padding:0 16px;line-height:1.9"><h1 style="font-size:22px">${title}</h1><p>${msg}</p></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
