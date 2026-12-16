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

// 公開アドレスは会社のドメイン（trial.／course.euphoria-edu.jp）。会社のCloudflareアカウントの入口 Worker
// （astro-trial-gate／astro-course-gate）がここへ中継し、Cloudflare が「CF-Worker: euphoria-edu.jp」をつけます。
// GATE_ON が "1" のとき、それ以外の直接のアクセスは公開アドレス（PUBLIC_ORIGIN）へ移します。
function viaGate(request) {
  return request.headers.get("cf-worker") === "euphoria-edu.jp";
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (env.GATE_ON === "1" && env.PUBLIC_ORIGIN && !viaGate(request)) {
      return Response.redirect(env.PUBLIC_ORIGIN + url.pathname + url.search, 302);
    }

    const email = await verifyAccess(request, env);
    if (!email) return page(403, "ログインが必要です", "このページは受講者専用です。案内メールに記載のURLから、登録したメールアドレスでログインしてください。");

    const area = env.AREA === "course" ? "course" : "trial";
    const path = url.pathname;
    const plan = planOf(email, env, area);

    if (path === "/") return Response.redirect(new URL(area === "course" ? "/course/" : "/trial/", url), 302);
    if (path === "/api/video") return video(url, env, area, email, plan);
    if (path === "/api/me") return json({ email, area, plan });
    if (path === "/api/progress" && request.method === "POST") return saveProgress(request, env, email, area);
    if (path === "/admin" || path.startsWith("/admin/")) return admin(request, env, email, url);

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
    if (area === "course" && env.DB && res.ok && (out.headers.get("Content-Type") || "").includes("text/html")) ctx.waitUntil(touch(env, email));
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

// ---- 進み具合の記録（本講座のみ。D1 データベース DB）----------------------
// users    … 受講者ごとの初回・最終アクセス日時と訪問回数
// progress … 開いた章（ch1〜ch8）、合格した確認テスト（test1〜test8）、補講ページ（hoko）
// reminders… 催促メールを送ったと記録した日時
const ITEM = /^(ch[1-8]|test[1-8]|hoko)$/;

async function touch(env, email) {
  const now = Date.now();
  try {
    await env.DB.prepare("INSERT INTO users (email, first_at, last_at, visits) VALUES (?1, ?2, ?2, 1) ON CONFLICT(email) DO UPDATE SET last_at = ?2, visits = visits + 1").bind(email.toLowerCase(), now).run();
  } catch {}
}

async function saveProgress(request, env, email, area) {
  if (area !== "course" || !env.DB) return json({ ok: false });
  let item = "";
  try { item = String((await request.json()).item || ""); } catch {}
  if (!ITEM.test(item)) return json({ ok: false }, 400);
  const now = Date.now();
  await env.DB.prepare("INSERT INTO progress (email, item, first_at, last_at) VALUES (?1, ?2, ?3, ?3) ON CONFLICT(email, item) DO UPDATE SET last_at = ?3").bind(email.toLowerCase(), item, now).run();
  return json({ ok: true });
}

// ---- 管理ページ（ADMIN_EMAILS に書いた人だけ）-------------------------------
function isAdmin(email, env) {
  const e = String(email).trim().toLowerCase();
  return String(env.ADMIN_EMAILS || "").toLowerCase().split(/[\s,、;]+/).includes(e);
}

async function admin(request, env, email, url) {
  if (!isAdmin(email, env) || !env.DB) return page(404, "ページが見つかりません", "<a href=\"/course/\">目次に戻る</a>");
  if (request.method === "POST") {
    const form = await request.formData();
    const who = String(form.get("email") || "").toLowerCase();
    if (who) await env.DB.prepare("INSERT INTO reminders (email, at) VALUES (?1, ?2)").bind(who, Date.now()).run();
    return Response.redirect(new URL("/admin/", url), 303);
  }
  const users = (await env.DB.prepare("SELECT email, first_at, last_at, visits FROM users ORDER BY last_at ASC").all()).results || [];
  const prog = (await env.DB.prepare("SELECT email, item FROM progress").all()).results || [];
  const rem = (await env.DB.prepare("SELECT email, MAX(at) AS at FROM reminders GROUP BY email").all()).results || [];
  let fb = [];
  try { fb = (await env.DB.prepare("SELECT * FROM feedback ORDER BY at DESC LIMIT 300").all()).results || []; } catch {}
  const by = {};
  for (const p of prog) (by[p.email] = by[p.email] || []).push(p.item);
  const remAt = Object.fromEntries(rem.map((r) => [r.email, r.at]));
  const day = (t) => (t ? new Date(t + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "/") : "－");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const avg = (rows, k) => (rows.reduce((a, r) => a + (+r[k] || 0), 0) / rows.length).toFixed(1);
  const PLAN = { basic: "ベーシック", standard: "スタンダード", pro: "プロ" };
  const rows = users.map((u) => {
    const items = by[u.email] || [];
    const chs = items.filter((i) => i.startsWith("ch")).map((i) => +i.slice(2));
    const tests = items.filter((i) => i.startsWith("test")).map((i) => +i.slice(4)).sort((a, b) => a - b);
    const maxCh = chs.length ? Math.max(...chs) : 0;
    const idle = Math.floor((Date.now() - u.last_at) / 864e5);
    const done = tests.includes(8);
    const stuck = !done && idle >= 14;
    const plan = planOf(u.email, env, "course");
    const next = maxCh ? `第${maxCh}章` : "第1章";
    const body = `受講者様\n\n星札クロスリーディング講座です。その後、学習の調子はいかがですか。\n\n前回は${next}まで進んでいらっしゃいます。1レッスンは約2分の動画とテキストなので、すきま時間に1つだけでも進めてみてください。\n\n受講ページ：https://astro-course.satsuma-nagomien.workers.dev/course/\n\n分からないところがあれば、このメールにそのまま返信してください。\n\n星札クロスリーディング講座`;
    const mail = `mailto:${encodeURIComponent(u.email)}?subject=${encodeURIComponent("【星札クロスリーディング講座】学習の進み具合はいかがですか")}&body=${encodeURIComponent(body)}`;
    return `<tr class="${stuck ? "stuck" : ""}"><td>${esc(u.email)}</td><td>${PLAN[plan]}</td><td>${day(u.first_at)}</td><td>${day(u.last_at)}<br><small>${idle}日前・${u.visits}回</small></td><td>${maxCh ? `第${maxCh}章` : "－"}</td><td>${tests.length ? tests.map((t) => (t === 8 ? "修了" : t)).join("・") : "－"}</td><td>${items.includes("hoko") ? "○" : "－"}</td><td>${done ? "修了" : stuck ? "<b>止まっています</b>" : "進行中"}</td><td><a class="btn" href="${mail}">催促メールを作る</a><form method="post"><input type="hidden" name="email" value="${esc(u.email)}"><button>送った</button></form><small>前回：${day(remAt[u.email])}</small></td></tr>`;
  }).join("");
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>受講者の進み具合</title>
<style>body{font-family:"Yu Gothic",sans-serif;margin:24px;color:#1c2a45}h1{font-size:22px}p{line-height:1.8}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{background:#1c2a45;color:#fff}tr.stuck{background:#fff4e0}small{color:#666}a.btn{display:inline-block;background:#a8721f;color:#fff;padding:4px 10px;border-radius:6px;text-decoration:none;margin-bottom:4px}form{display:inline}button{margin-left:4px}</style>
<h1>受講者の進み具合</h1><p>本講座の受講ページに1度でもログインした人の一覧です（アクセスの古い順）。最後のアクセスから14日以上たち、修了していない人は<b>色つき</b>で表示します。<br>「催促メールを作る」を押すとメールの下書きが開きます。送ったら「送った」を押すと、前回の日付が記録されます。<br>一度もログインしていない人は、この一覧には出ません。</p>
<table><tr><th>メール</th><th>プラン</th><th>初回</th><th>最終アクセス</th><th>開いた章（最大）</th><th>合格したテスト</th><th>補講</th><th>状態</th><th>催促</th></tr>${rows || '<tr><td colspan="9">まだ記録がありません</td></tr>'}</table>
<p><small>件数：${users.length}人</small></p>
<h2 id="monitor" style="margin-top:40px">モニターの感想（星札アプリ）</h2><p>モニター用アプリ https://monitor.euphoria-edu.jp/ から届いた感想です（新しい順）。講座のページなどで紹介してよいのは「紹介」が「◯ 可」の感想だけです。消去のお申し出があったら、受付番号でこの表から探してください。メールアドレスがある方には、特典として体験講座を無料でご案内します（先着20名・手順書の第5部）。講座のご案内を送ってよいのは「講座案内：希望する」の方だけです。${fb.length ? `平均：分かりやすさ ${avg(fb, "clear")}／また使いたい ${avg(fb, "again")}（5点満点・${fb.length}件）` : ""}</p>
<table><tr><th>受付番号・日付</th><th>紹介</th><th>お名前</th><th>年代・経験</th><th>使った機能</th><th>分かりやすさ</th><th>また使いたい</th><th>よかったところ</th><th>分かりにくい・欲しい機能</th><th>講座</th><th>値段</th><th>メール（特典の体験講座を送る）</th></tr>${fb.map((r) => `<tr><td>${r.id}<br><small>${day(r.at)}</small></td><td>${r.publish === "紹介可" ? "◯ 可" : r.publish === "紹介不可" ? "<b>✕ 不可</b>" : "（未確認）"}</td><td>${esc(r.name || "－")}</td><td>${esc(r.age)}<br><small>${esc(r.exp)}</small></td><td>${esc(r.used || "－")}</td><td>${r.clear}</td><td>${r.again}</td><td>${esc(r.good || "")}</td><td>${esc(r.want || "")}</td><td>${esc(r.course || "－")}</td><td>${esc(r.price || "－")}</td><td>${esc(r.email || "")}${r.email ? `<br><small>${r.news ? "講座案内：希望する" : "講座案内：送らない"}</small>` : ""}</td></tr>`).join("") || '<tr><td colspan="12">まだ感想はありません</td></tr>'}</table></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
