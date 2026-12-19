// 星札クロスリーディング講座 受講者専用サイト
//
// 同じコードを2つの Worker で動かします（設定ファイルだけが違います）。
//   astro-trial  … 体験講座だけ見られる（AREA = "trial"）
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
    if (path.startsWith("/cert-assets/") && !isAdmin(email, env)) return page(404, "ページが見つかりません", "<a href=\"/course/\">目次に戻る</a>");
    if (area === "course" && (path === "/course/tensaku" || path === "/course/tensaku/")) return tensaku(request, env, email, plan, url);
    if (area === "course" && (path === "/course/shitsumon" || path === "/course/shitsumon/")) return shitsumon(request, env, email, url);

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
  if (url.pathname === "/admin/cert") return certPage(request, env, url);
  if (url.pathname === "/admin/cert/seal") return request.method === "POST" ? sealUpload(request, env, url) : certSeal(env);
  if (request.method === "POST") {
    const form = await request.formData();
    const action = String(form.get("action") || "");
    if (action === "reply") {
      const id = +form.get("id");
      const reply = String(form.get("reply") || "").trim();
      if (id && reply) await env.DB.prepare("UPDATE tensaku SET reply = ?1, replied_at = ?2 WHERE id = ?3").bind(reply, Date.now(), id).run();
      return Response.redirect(new URL("/admin/#tensaku", url), 303);
    }
    if (action === "qreply") {
      const id = +form.get("id");
      const reply = String(form.get("reply") || "").trim();
      if (id && reply) await env.DB.prepare("UPDATE shitsumon SET reply = ?1, replied_at = ?2 WHERE id = ?3").bind(reply, Date.now(), id).run();
      return Response.redirect(new URL("/admin/#shitsumon", url), 303);
    }
    if (action === "start") {
      const who = String(form.get("email") || "").toLowerCase();
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(form.get("start") || ""));
      if (who && m) await env.DB.prepare("UPDATE tensaku_start SET start_at = ?1 WHERE email = ?2").bind(Date.UTC(+m[1], +m[2] - 1, +m[3]) - 9 * 3600e3, who).run();
      return Response.redirect(new URL("/admin/#tensaku", url), 303);
    }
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
  let certBy = {};
  try { await certTable(env); certBy = Object.fromEntries(((await env.DB.prepare("SELECT email, no, issued_at FROM certs").all()).results || []).map((c) => [c.email, c])); } catch {}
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
    return `<tr class="${stuck ? "stuck" : ""}"><td>${esc(u.email)}</td><td>${PLAN[plan]}</td><td>${day(u.first_at)}</td><td>${day(u.last_at)}<br><small>${idle}日前・${u.visits}回</small></td><td>${maxCh ? `第${maxCh}章` : "－"}</td><td>${tests.length ? tests.map((t) => (t === 8 ? "修了" : t)).join("・") : "－"}</td><td>${items.includes("hoko") ? "○" : "－"}</td><td>${done ? (RANK[plan] >= RANK.standard ? `修了<br><a class="btn" href="/admin/cert?email=${encodeURIComponent(u.email)}">${certBy[u.email] ? "修了証を見る" : "修了証を作る"}</a>${certBy[u.email] ? `<br><small>${certNo(certBy[u.email])}</small>` : ""}` : "修了") : stuck ? "<b>止まっています</b>" : "進行中"}</td><td><a class="btn" href="${mail}">催促メールを作る</a><form method="post"><input type="hidden" name="email" value="${esc(u.email)}"><button>送った</button></form><small>前回：${day(remAt[u.email])}</small></td></tr>`;
  }).join("");
  const tk = (await shitsumonAdmin(env)) + (await tensakuAdmin(env, (e) => planOf(e, env, "course")));
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>受講者の進み具合</title>
<style>body{font-family:"Yu Gothic",sans-serif;margin:24px;color:#1c2a45}h1{font-size:22px}p{line-height:1.8}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid #ddd;padding:8px;text-align:left;vertical-align:top}th{background:#1c2a45;color:#fff}tr.stuck{background:#fff4e0}small{color:#666}a.btn{display:inline-block;background:#a8721f;color:#fff;padding:4px 10px;border-radius:6px;text-decoration:none;margin-bottom:4px}form{display:inline}button{margin-left:4px}</style>
<h1>受講者の進み具合</h1><p>本講座の受講ページに1度でもログインした人の一覧です（アクセスの古い順）。最後のアクセスから14日以上たち、修了していない人は<b>色つき</b>で表示します。<br>「催促メールを作る」を押すとメールの下書きが開きます。送ったら「送った」を押すと、前回の日付が記録されます。<br>一度もログインしていない人は、この一覧には出ません。</p>
<table><tr><th>メール</th><th>プラン</th><th>初回</th><th>最終アクセス</th><th>開いた章（最大）</th><th>合格したテスト</th><th>補講</th><th>状態</th><th>催促</th></tr>${rows || '<tr><td colspan="9">まだ記録がありません</td></tr>'}</table>
<p><small>件数：${users.length}人</small></p>
${tk}
<h2 id="monitor" style="margin-top:40px">モニターの感想（星札アプリ）</h2><p>モニター用アプリ https://monitor.euphoria-edu.jp/ から届いた感想です（新しい順）。講座のページなどで紹介してよいのは「紹介」が「◯ 可」の感想だけです。消去のお申し出があったら、受付番号でこの表から探してください。メールアドレスがある方には、特典として体験講座を無料でご案内します（先着20名・手順書の第5部）。講座のご案内を送ってよいのは「講座案内：希望する」の方だけです。${fb.length ? `平均：分かりやすさ ${avg(fb, "clear")}／また使いたい ${avg(fb, "again")}（5点満点・${fb.length}件）` : ""}</p>
<table><tr><th>受付番号・日付</th><th>紹介</th><th>お名前</th><th>年代・経験</th><th>使った機能</th><th>分かりやすさ</th><th>また使いたい</th><th>よかったところ</th><th>分かりにくい・欲しい機能</th><th>講座</th><th>値段</th><th>メール（特典の体験講座を送る）</th></tr>${fb.map((r) => `<tr><td>${r.id}<br><small>${day(r.at)}</small></td><td>${r.publish === "紹介可" ? "◯ 可" : r.publish === "紹介不可" ? "<b>✕ 不可</b>" : "（未確認）"}</td><td>${esc(r.name || "－")}</td><td>${esc(r.age)}<br><small>${esc(r.exp)}</small></td><td>${esc(r.used || "－")}</td><td>${r.clear}</td><td>${r.again}</td><td>${esc(r.good || "")}</td><td>${esc(r.want || "")}</td><td>${esc(r.course || "－")}</td><td>${esc(r.price || "－")}</td><td>${esc(r.email || "")}${r.email ? `<br><small>${r.news ? "講座案内：希望する" : "講座案内：送らない"}</small>` : ""}</td></tr>`).join("") || '<tr><td colspan="12">まだ感想はありません</td></tr>'}</table></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

// ---- 添削の提出（スタンダード20件・プロ40件。申込みから1年）-----------------
// tensaku       … 提出された鑑定文と、運営からの返却
// tensaku_start … 1年の期限の起点（はじめは初回ログイン日。管理ページで申込み日に直せます）
const TENSAKU_QUOTA = { standard: 20, pro: 40 };
const TENSAKU_MAX = 2400; // 鑑定文は2,000字程度まで（少しの超過は受け付ける）
const YEAR = 365 * 864e5;
const escH = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ymd = (t) => (t ? new Date(t + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "/") : "－");

async function tensakuTables(env) {
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tensaku (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, at INTEGER NOT NULL, spread TEXT, question TEXT, cards TEXT, body TEXT, reply TEXT, replied_at INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS tensaku_start (email TEXT PRIMARY KEY, start_at INTEGER NOT NULL)"),
  ]);
}

async function tensakuStart(env, email) {
  const row = await env.DB.prepare("SELECT start_at FROM tensaku_start WHERE email = ?1").bind(email).first();
  if (row) return row.start_at;
  const u = await env.DB.prepare("SELECT first_at FROM users WHERE email = ?1").bind(email).first();
  const at = (u && u.first_at) || Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO tensaku_start (email, start_at) VALUES (?1, ?2)").bind(email, at).run();
  return at;
}

// 3営業日の目安（土日を除いて数える。祝日は含めていません）
function plus3biz(t) {
  let d = new Date(t + 9 * 3600e3), n = 0;
  while (n < 3) { d = new Date(d.getTime() + 864e5); const w = d.getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return d.getTime() - 9 * 3600e3;
}

async function tensaku(request, env, email, plan, url) {
  const quota = TENSAKU_QUOTA[plan] || 0;
  if (!quota) return page(403, "このページはご利用のプランに含まれていません", "鑑定添削は、スタンダード・プロフェッショナルの方向けです。プランについてのご質問は、案内メールの連絡先までお問い合わせください。<br><a href=\"/course/\">目次に戻る</a>");
  if (!env.DB) return page(500, "ただいま準備中です", "しばらくしてから、もう一度開いてください。");
  const me = email.toLowerCase();
  await tensakuTables(env);
  const start = await tensakuStart(env, me);
  const end = start + YEAR;
  const used = (await env.DB.prepare("SELECT COUNT(*) AS n FROM tensaku WHERE email = ?1").bind(me).first()).n || 0;
  const left = Math.max(0, quota - used);
  const open = Date.now() < end;

  if (request.method === "POST") {
    const back = (q) => Response.redirect(new URL("/course/tensaku/?" + q, url), 303);
    if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return back("err=origin");
    if (!open) return back("err=expired");
    if (!left) return back("err=full");
    const f = await request.formData();
    const spread = f.get("spread") === "3枚引き" ? "3枚引き" : f.get("spread") === "7天体スプレッド" ? "7天体スプレッド" : "";
    const question = String(f.get("question") || "").trim().slice(0, 300);
    const cards = String(f.get("cards") || "").trim().slice(0, 1000);
    const body = String(f.get("body") || "").trim();
    if (!spread || !question || !cards || body.length < 50) return back("err=empty");
    if (body.length > TENSAKU_MAX) return back("err=long");
    if (f.get("agree") !== "1") return back("err=agree");
    const dup = await env.DB.prepare("SELECT id FROM tensaku WHERE email = ?1 AND body = ?2").bind(me, body).first();
    if (dup) return back("err=dup");
    await env.DB.prepare("INSERT INTO tensaku (email, at, spread, question, cards, body) VALUES (?1, ?2, ?3, ?4, ?5, ?6)").bind(me, Date.now(), spread, question, cards, body).run();
    return back("ok=1");
  }

  const ERR = {
    origin: "送信できませんでした。受講ページを開き直して、もう一度お試しください。",
    expired: "添削の期限を過ぎているため、提出できません。",
    full: "添削の件数をすべて使い切っているため、提出できません。",
    empty: "スプレッド・問い・出たカード・鑑定文（50字以上）をすべて入れてください。",
    long: `鑑定文が長すぎます。${TENSAKU_MAX.toLocaleString()}字以内にまとめてください。`,
    agree: "「1件として数えます」の確認にチェックを入れてください。",
    dup: "同じ鑑定文がすでに提出されています（二重送信を防ぐため、受け付けていません）。",
  };
  const msg = url.searchParams.get("ok") ? '<div class="box" style="background:var(--ok-soft)"><p class="box-title">提出を受け付けました</p><p>3営業日以内に、このページでお返しします（土日祝・年末年始を除く）。お返ししたら、メールでもお知らせします。</p></div>'
    : ERR[url.searchParams.get("err")] ? `<div class="box" style="background:#fbe9e7"><p class="box-title">提出できませんでした</p><p>${ERR[url.searchParams.get("err")]}</p></div>` : "";
  const list = (await env.DB.prepare("SELECT id, at, spread, question, cards, body, reply, replied_at FROM tensaku WHERE email = ?1 ORDER BY at DESC").bind(me).all()).results || [];
  const PLAN = { standard: "スタンダード", pro: "プロフェッショナル" };

  const form = open && left ? `<h2 class="section-title">鑑定文を提出する</h2>
<form method="post" class="box tk" onsubmit="this.querySelector('button').disabled=true">
<p class="box-title">スプレッド</p>
<label><input type="radio" name="spread" value="7天体スプレッド" required> 7天体スプレッド</label>　<label><input type="radio" name="spread" value="3枚引き"> 3枚引き</label>
<p class="box-title">問い</p><p class="hint">誰が・いつまでに・何をするために、がわかる問いにします。相談者のお名前は書かず、「Aさん」などの記号にしてください。</p>
<input name="question" maxlength="300" required placeholder="例：Aさんが、3月末までに転職先を決めるために、いま意識するとよいことは？">
<p class="box-title">出たカード</p><p class="hint">席（天体）・カード名・正位置／逆位置を書きます。共鳴スコアをつけた方は、点数も書いてください。</p>
<textarea name="cards" rows="5" maxlength="1000" required placeholder="例：太陽：女帝（正）3点／月：カップの2（逆）1点 …"></textarea>
<p class="box-title">鑑定文</p><p class="hint">相談者にお伝えする文章のとおりに書きます（2,000字程度まで）。</p>
<textarea name="body" rows="14" maxlength="${TENSAKU_MAX}" required oninput="this.form.querySelector('.cnt').textContent=this.value.length"></textarea>
<p class="hint" style="text-align:right"><span class="cnt">0</span>字</p>
<label><input type="checkbox" name="agree" value="1" required> この提出を添削1件として数えることを確認しました（直した鑑定文を出し直すときも1件です）</label>
<p style="margin-top:14px"><button type="submit" class="tk-btn">提出する</button></p>
</form>` : `<div class="box"><p class="box-title">新しい提出は受け付けていません</p><p>${open ? "添削の件数をすべて使い切りました。" : "添削の期限を過ぎました。"}これまでの添削は、下の一覧でいつでも読み返せます。</p></div>`;

  const items = list.map((r, i) => `<details class="box tk-item"${i === 0 ? " open" : ""}><summary><b>${ymd(r.at)}</b>　${escH(r.spread)}　${r.reply ? '<span class="tk-done">お返し済み</span>' : '<span class="tk-wait">確認中</span>'}<br><small>${escH(r.question)}</small></summary>
<p class="box-title">出たカード</p><p class="pre">${escH(r.cards)}</p><p class="box-title">鑑定文</p><p class="pre">${escH(r.body)}</p>
${r.reply ? `<p class="box-title">添削（${ymd(r.replied_at)}）</p><div class="pre tk-reply">${escH(r.reply)}</div>` : "<p><small>3営業日以内にお返しします。</small></p>"}</details>`).join("");

  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>鑑定添削｜星札クロスリーディング講座</title><link rel="icon" href="/cards/17.webp">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;700&family=Zen+Old+Mincho:wght@600;700&display=swap"><link rel="stylesheet" href="/assets/style.css">
<style>.tk input[type=text],.tk input:not([type]),.tk textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:inherit}.tk .box-title{margin-top:16px}.hint{font-size:.85rem;color:var(--muted);margin:0 0 6px}.tk-btn{background:var(--accent);color:#fff;border:0;border-radius:999px;padding:12px 28px;font:inherit;font-weight:700;cursor:pointer}.tk-btn:disabled{opacity:.5}.pre{white-space:pre-wrap;word-break:break-word}.tk-reply{background:var(--accent-soft);padding:12px;border-radius:8px}.tk-done{color:var(--ok);font-weight:700}.tk-wait{color:var(--accent);font-weight:700}.tk-item summary{cursor:pointer;line-height:1.7}.stat{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;text-align:center}.stat b{display:block;font-size:1.4rem}</style></head>
<body><div class="wrap lesson" style="max-width:760px">
<div class="lesson-head"><p class="crumb"><a href="/course/">目次</a> ＞ 鑑定添削</p><h1>鑑定添削</h1>
<p class="meta">講座で学んだ手順で鑑定した文章を提出すると、「問いの設計・星との照合・共鳴スコア・伝え方」に沿って、直しどころと直した例をお返しします。鑑定の当たり外れを判定するものではありません。</p></div>
${msg}
<div class="box stat"><div><small>プラン</small><b>${PLAN[plan]}</b></div><div><small>残り</small><b>${left}件</b><small>${quota}件中</small></div><div><small>期限</small><b>${ymd(end - 864e5)}</b><small>まで</small></div></div>
<p class="hint">1つの問いについて1回展開した鑑定と、その鑑定文（2,000字程度まで）を1件と数えます。直した鑑定文を出し直すときも1件です。期限を過ぎた分・使い切れなかった分の返金や繰り越しはありません。期限の日付が申込み日とずれているときは、案内メールの連絡先までお知らせください。</p>
${form}
<h2 class="section-title" style="margin-top:32px">これまでの提出</h2>
${items || "<p>まだ提出はありません。</p>"}
<p><a href="/course/">← 目次に戻る</a></p>
</div></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin" } });
}

// 管理ページ用：添削の一覧（未返却を上に）と、期限の起点の一覧
async function tensakuAdmin(env, planOfEmail) {
  try { await tensakuTables(env); } catch { return ""; }
  const rows = (await env.DB.prepare("SELECT * FROM tensaku ORDER BY (reply IS NOT NULL), at ASC LIMIT 500").all()).results || [];
  const starts = (await env.DB.prepare("SELECT s.email, s.start_at, (SELECT COUNT(*) FROM tensaku t WHERE t.email = s.email) AS used FROM tensaku_start s ORDER BY s.start_at").all()).results || [];
  const usedBy = Object.fromEntries(starts.map((s) => [s.email, s.used]));
  const waiting = rows.filter((r) => !r.reply).length;
  const body = rows.map((r) => {
    const plan = planOfEmail(r.email);
    const quota = TENSAKU_QUOTA[plan] || 0;
    const due = plus3biz(r.at);
    const late = !r.reply && Date.now() > due;
    const mailBody = `受講者様\n\n星札クロスリーディング講座です。${ymd(r.at)}にご提出いただいた鑑定文の添削をお返ししました。\n\n受講ページの「鑑定添削」でご覧ください。\nhttps://course.euphoria-edu.jp/course/tensaku/\n\n星札クロスリーディング講座`;
    const mail = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent("【星札クロスリーディング講座】添削をお返ししました")}&body=${encodeURIComponent(mailBody)}`;
    return `<tr class="${late ? "stuck" : ""}"><td>${r.id}<br><small>${ymd(r.at)}</small><br><small>目安 ${ymd(due)}</small></td><td>${escH(r.email)}<br><small>${quota ? `${usedBy[r.email] || 0}／${quota}件` : "プラン外"}</small></td><td>${escH(r.spread)}</td><td><b>${escH(r.question)}</b><details><summary>カードと鑑定文（${(r.body || "").length}字）</summary><p class="pre">${escH(r.cards)}</p><hr><p class="pre">${escH(r.body)}</p></details></td>
<td><form method="post"><input type="hidden" name="action" value="reply"><input type="hidden" name="id" value="${r.id}"><textarea name="reply" rows="${r.reply ? 4 : 6}" style="width:100%;min-width:260px">${escH(r.reply || "")}</textarea><br><button>${r.reply ? "直して保存" : "返却する"}</button></form>${r.reply ? `<small>返却：${ymd(r.replied_at)}</small><br><a class="btn" href="${mail}">お知らせメールを作る</a>` : ""}</td></tr>`;
  }).join("");
  const st = starts.map((s) => `<tr><td>${escH(s.email)}</td><td>${s.used}件</td><td>${ymd(s.start_at + YEAR - 864e5)}</td><td><form method="post"><input type="hidden" name="action" value="start"><input type="hidden" name="email" value="${escH(s.email)}"><input type="date" name="start" value="${ymd(s.start_at).replace(/\//g, "-")}"><button>起点を直す</button></form></td></tr>`).join("");
  return `<h2 id="tensaku" style="margin-top:40px">添削の提出（未返却 ${waiting}件）</h2>
<p>受講ページの「鑑定添削」から届いた提出です。まだ返していないものが上に並びます。土日を除いた3営業日の目安（祝日は含めていません）を過ぎたものは<b>色つき</b>です。<br>添削を書いて「返却する」を押すと、受講者のページに表示されます。そのあと「お知らせメールを作る」でメールの下書きを開いて送ってください。</p>
<style>.pre{white-space:pre-wrap;word-break:break-word}</style>
<table><tr><th>受付番号・提出日</th><th>メール・件数</th><th>スプレッド</th><th>問い・鑑定文</th><th>添削（返却）</th></tr>${body || '<tr><td colspan="5">まだ提出はありません</td></tr>'}</table>
<h3 style="margin-top:28px">添削の期限（1年）の起点</h3>
<p>はじめは、その人が受講ページに初めてログインした日を起点にしています。申込み日（決済日）に合わせたいときは、日付を選んで「起点を直す」を押してください。期限は起点から1年です。</p>
<table><tr><th>メール</th><th>使った件数</th><th>期限</th><th>起点</th></tr>${st || '<tr><td colspan="4">まだありません（添削のページを開いた人から並びます）</td></tr>'}</table>`;
}

// ---- 学習中の質問（全プラン・ひとり月3問・毎月1日に戻る。3営業日以内に返事）--------
// shitsumon … 届いた質問と、運営からの返事
const Q_PER_MONTH = 3;
const Q_MAX = 1000;
const Q_TOPICS = ["第1章", "第2章", "第3章", "第4章", "第5章", "第6章", "第7章", "第8章", "補講動画", "教材PDF", "その他"];

function monthStart(t = Date.now()) { // 日本時間の今月1日0時
  const d = new Date(t + 9 * 3600e3);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 9 * 3600e3;
}

async function qTable(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS shitsumon (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL, at INTEGER NOT NULL, topic TEXT, body TEXT, reply TEXT, replied_at INTEGER)").run();
}

async function shitsumon(request, env, email, url) {
  if (!env.DB) return page(500, "ただいま準備中です", "しばらくしてから、もう一度開いてください。");
  const me = email.toLowerCase();
  await qTable(env);
  const used = (await env.DB.prepare("SELECT COUNT(*) AS n FROM shitsumon WHERE email = ?1 AND at >= ?2").bind(me, monthStart()).first()).n || 0;
  const left = Math.max(0, Q_PER_MONTH - used);

  if (request.method === "POST") {
    const back = (q) => Response.redirect(new URL("/course/shitsumon/?" + q, url), 303);
    if (request.headers.get("origin") && request.headers.get("origin") !== url.origin) return back("err=origin");
    if (!left) return back("err=full");
    const f = await request.formData();
    const topic = Q_TOPICS.includes(String(f.get("topic"))) ? String(f.get("topic")) : "";
    const body = String(f.get("body") || "").trim();
    if (!topic || body.length < 5) return back("err=empty");
    if (body.length > Q_MAX) return back("err=long");
    const dup = await env.DB.prepare("SELECT id FROM shitsumon WHERE email = ?1 AND body = ?2").bind(me, body).first();
    if (dup) return back("err=dup");
    await env.DB.prepare("INSERT INTO shitsumon (email, at, topic, body) VALUES (?1, ?2, ?3, ?4)").bind(me, Date.now(), topic, body).run();
    return back("ok=1");
  }

  const ERR = {
    origin: "送信できませんでした。受講ページを開き直して、もう一度お試しください。",
    full: `今月の質問（${Q_PER_MONTH}問）はすべて使いました。来月1日から、また送れます。`,
    empty: "どこについての質問かを選び、質問を書いてください。",
    long: `質問が長すぎます。${Q_MAX.toLocaleString()}字以内にまとめてください。`,
    dup: "同じ質問がすでに届いています（二重送信を防ぐため、受け付けていません）。",
  };
  const e = url.searchParams.get("err");
  const msg = url.searchParams.get("ok") ? '<div class="box" style="background:var(--ok-soft)"><p class="box-title">質問を受け付けました</p><p>3営業日以内に、このページでお返事します（土日祝・年末年始を除く）。お返事したら、メールでもお知らせします。</p></div>'
    : ERR[e] ? `<div class="box" style="background:#fbe9e7"><p class="box-title">送れませんでした</p><p>${ERR[e]}</p></div>` : "";
  const list = (await env.DB.prepare("SELECT id, at, topic, body, reply, replied_at FROM shitsumon WHERE email = ?1 ORDER BY at DESC").bind(me).all()).results || [];
  const nextMonth = ymd(monthStart(monthStart() + 40 * 864e5));

  const form = left ? `<h2 class="section-title">質問する</h2>
<form method="post" class="box tk" onsubmit="this.querySelector('button').disabled=true">
<p class="box-title">どこについての質問ですか</p>
<select name="topic" required><option value="">選んでください</option>${Q_TOPICS.map((t) => `<option>${t}</option>`).join("")}</select>
<p class="box-title">質問</p><p class="hint">どのレッスンの、どの部分がわからないかを書いていただくと、お返事しやすくなります。ご自分で書いた鑑定文を見てほしいときは、「鑑定添削」（スタンダード・プロフェッショナル）をお使いください。</p>
<textarea name="body" rows="8" maxlength="${Q_MAX}" required oninput="this.form.querySelector('.cnt').textContent=this.value.length"></textarea>
<p class="hint" style="text-align:right"><span class="cnt">0</span>字</p>
<p><button type="submit" class="tk-btn">送る</button></p>
</form>` : `<div class="box"><p class="box-title">今月の質問はすべて使いました</p><p>${nextMonth}から、また${Q_PER_MONTH}問送れます。これまでのお返事は、下の一覧でいつでも読み返せます。</p></div>`;

  const items = list.map((r, i) => `<details class="box tk-item"${i === 0 ? " open" : ""}><summary><b>${ymd(r.at)}</b>　${escH(r.topic)}　${r.reply ? '<span class="tk-done">お返事済み</span>' : '<span class="tk-wait">確認中</span>'}</summary>
<p class="box-title">質問</p><p class="pre">${escH(r.body)}</p>
${r.reply ? `<p class="box-title">お返事（${ymd(r.replied_at)}）</p><div class="pre tk-reply">${escH(r.reply)}</div>` : "<p><small>3営業日以内にお返事します。</small></p>"}</details>`).join("");

  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>学習中の質問｜星札クロスリーディング講座</title><link rel="icon" href="/cards/17.webp">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;700&family=Zen+Old+Mincho:wght@600;700&display=swap"><link rel="stylesheet" href="/assets/style.css">
<style>.tk select,.tk textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:inherit}.tk .box-title{margin-top:16px}.hint{font-size:.85rem;color:var(--muted);margin:0 0 6px}.tk-btn{background:var(--accent);color:#fff;border:0;border-radius:999px;padding:12px 28px;font:inherit;font-weight:700;cursor:pointer}.tk-btn:disabled{opacity:.5}.pre{white-space:pre-wrap;word-break:break-word}.tk-reply{background:var(--accent-soft);padding:12px;border-radius:8px}.tk-done{color:var(--ok);font-weight:700}.tk-wait{color:var(--accent);font-weight:700}.tk-item summary{cursor:pointer;line-height:1.7}.stat{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;text-align:center}.stat b{display:block;font-size:1.4rem}</style></head>
<body><div class="wrap lesson" style="max-width:760px">
<div class="lesson-head"><p class="crumb"><a href="/course/">目次</a> ＞ 学習中の質問</p><h1>学習中の質問</h1>
<p class="meta">レッスンの内容で、わからないところを質問できます。3営業日以内に、このページでお返事します（土日祝・年末年始を除く）。</p></div>
${msg}
<div class="box stat"><div><small>今月の残り</small><b>${left}問</b><small>${Q_PER_MONTH}問中</small></div><div><small>次に戻る日</small><b>${nextMonth}</b></div></div>
<p class="hint">質問はおひとり月に${Q_PER_MONTH}問までで、毎月1日に元に戻ります（使わなかった分の繰り越しはありません）。講座の内容についての質問にお答えします。個人的な鑑定のご依頼にはお答えできません。</p>
${form}
<h2 class="section-title" style="margin-top:32px">これまでの質問</h2>
${items || "<p>まだ質問はありません。</p>"}
<p><a href="/course/">← 目次に戻る</a></p>
</div></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin" } });
}

async function shitsumonAdmin(env) {
  try { await qTable(env); } catch { return ""; }
  const rows = (await env.DB.prepare("SELECT * FROM shitsumon ORDER BY (reply IS NOT NULL), at ASC LIMIT 500").all()).results || [];
  const waiting = rows.filter((r) => !r.reply).length;
  const body = rows.map((r) => {
    const due = plus3biz(r.at);
    const late = !r.reply && Date.now() > due;
    const mailBody = `受講者様\n\n星札クロスリーディング講座です。${ymd(r.at)}にいただいたご質問にお返事しました。\n\n受講ページの「学習中の質問」でご覧ください。\nhttps://course.euphoria-edu.jp/course/shitsumon/\n\n星札クロスリーディング講座`;
    const mail = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent("【星札クロスリーディング講座】ご質問にお返事しました")}&body=${encodeURIComponent(mailBody)}`;
    return `<tr class="${late ? "stuck" : ""}"><td>${r.id}<br><small>${ymd(r.at)}</small><br><small>目安 ${ymd(due)}</small></td><td>${escH(r.email)}</td><td>${escH(r.topic)}</td><td><p class="pre">${escH(r.body)}</p></td>
<td><form method="post"><input type="hidden" name="action" value="qreply"><input type="hidden" name="id" value="${r.id}"><textarea name="reply" rows="${r.reply ? 4 : 6}" style="width:100%;min-width:260px">${escH(r.reply || "")}</textarea><br><button>${r.reply ? "直して保存" : "返事する"}</button></form>${r.reply ? `<small>返事：${ymd(r.replied_at)}</small><br><a class="btn" href="${mail}">お知らせメールを作る</a>` : ""}</td></tr>`;
  }).join("");
  return `<h2 id="shitsumon" style="margin-top:40px">学習中の質問（未返事 ${waiting}件）</h2>
<p>受講ページの「学習中の質問」から届いた質問です（全プラン・ひとり月${Q_PER_MONTH}問まで）。まだ返事をしていないものが上に並びます。土日を除いた3営業日の目安（祝日は含めていません）を過ぎたものは<b>色つき</b>です。<br>返事を書いて「返事する」を押すと、受講者のページに表示されます。そのあと「お知らせメールを作る」でメールを送ってください。</p>
<table><tr><th>受付番号・日付</th><th>メール</th><th>どこについて</th><th>質問</th><th>返事</th></tr>${body || '<tr><td colspan="5">まだ質問はありません</td></tr>'}</table>`;
}

// ---- 修了証（管理ページから1人ずつ作る。番号は HF-発行年-連番）--------------------
// certs … 発行した修了証（1人1枚。お名前を直しても番号は変わらない）
// 証書の背景と角印は /cert-assets/ に置き、管理者だけが読めるようにしている
async function certTable(env) {
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS certs (no INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, issued_at INTEGER NOT NULL)"),
    // 角印の画像はリポジトリに置かず、管理ページから登録してデータベースに入れる
    env.DB.prepare("CREATE TABLE IF NOT EXISTS cert_files (name TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL)"),
  ]);
}

async function certSeal(env) { // 管理者だけが呼ぶ（入口で確認済み）
  await certTable(env);
  const r = await env.DB.prepare("SELECT mime, data FROM cert_files WHERE name = 'seal'").first();
  if (!r) return new Response("", { status: 404 });
  return new Response(Uint8Array.from(atob(r.data), (ch) => ch.charCodeAt(0)), { headers: { "Content-Type": r.mime, "Cache-Control": "private, no-store" } });
}

async function sealUpload(request, env, url) {
  const f = await request.formData();
  const file = f.get("seal");
  if (file && typeof file === "object" && file.size > 0 && file.size <= 1500000 && /^image\/(png|webp|jpeg)$/.test(file.type)) {
    const u8 = new Uint8Array(await file.arrayBuffer());
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    await certTable(env);
    await env.DB.prepare("INSERT INTO cert_files (name, mime, data, at) VALUES ('seal', ?1, ?2, ?3) ON CONFLICT(name) DO UPDATE SET mime = ?1, data = ?2, at = ?3").bind(file.type, btoa(s), Date.now()).run();
  }
  const back = String(f.get("back") || "");
  return Response.redirect(new URL("/admin/cert" + (back ? "?email=" + encodeURIComponent(back) : ""), url), 303);
}
const certNo = (c) => `HF-${new Date(c.issued_at + 9 * 3600e3).getUTCFullYear()}-${String(c.no).padStart(4, "0")}`;
const jpDate = (t) => { const d = new Date(t + 9 * 3600e3); return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`; };

async function certPage(request, env, url) {
  await certTable(env);
  if (request.method === "POST") {
    const f = await request.formData();
    const who = String(f.get("email") || "").trim().toLowerCase();
    const name = String(f.get("name") || "").trim().slice(0, 40);
    if (who && name) {
      await env.DB.prepare("INSERT INTO certs (email, name, issued_at) VALUES (?1, ?2, ?3) ON CONFLICT(email) DO UPDATE SET name = ?2").bind(who, name, Date.now()).run();
    }
    return Response.redirect(new URL("/admin/cert?email=" + encodeURIComponent(who), url), 303);
  }
  const who = String(url.searchParams.get("email") || "").trim().toLowerCase();
  const c = who ? await env.DB.prepare("SELECT * FROM certs WHERE email = ?1").bind(who).first() : null;
  const hasSeal = !!(await env.DB.prepare("SELECT at FROM cert_files WHERE name = 'seal'").first());
  const sealForm = `<form method="post" action="/admin/cert/seal" enctype="multipart/form-data" style="margin-top:8px"><input type="hidden" name="back" value="${escH(who)}">${hasSeal ? "角印：登録済み（差し替えるときは画像を選んで登録）" : "<b style=\"color:#ffb4a8\">角印がまだ登録されていません。</b>角印の画像（PNG・背景が透明なもの）を選んで登録してください（最初の1回だけ）。"} <input type="file" name="seal" accept="image/png,image/webp,image/jpeg" required> <button>角印を登録</button></form>`;
  const form = `<form method="post" class="bar"><input type="hidden" name="email" value="${escH(who)}"><label>修了証に載せるお名前 <input name="name" value="${escH(c ? c.name : "")}" required maxlength="40" placeholder="例：星野 花子"></label> <button>${c ? "お名前を直す" : "修了証を作る"}</button></form>`;
  const head = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>修了証${c ? "｜" + escH(c.name) + "様" : ""}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Old+Mincho:wght@600;700&display=swap">
<style>@page{size:A4 portrait;margin:0}html,body{margin:0}body{font-family:"Yu Mincho","YuMincho","Zen Old Mincho","BIZ UDMincho",serif;color:#1d2a5a;background:#ddd}
.tools{font-family:"Yu Gothic",sans-serif;background:#1c2a45;color:#fff;padding:14px 18px;line-height:1.8}.tools a{color:#f5d98b}.bar input{font:inherit;padding:4px 8px;width:16em}.bar button,.print{font:inherit;padding:6px 14px;margin-left:6px;cursor:pointer}
.page{position:relative;width:210mm;height:297mm;margin:16px auto;background:#fff url("/cert-assets/bg.jpg") center/100% 100% no-repeat;-webkit-print-color-adjust:exact;print-color-adjust:exact;box-shadow:0 4px 20px rgba(0,0,0,.2)}
.f{position:absolute;display:flex;align-items:flex-end;white-space:nowrap;font-weight:600}
.name{left:41.6mm;width:114.5mm;top:137mm;height:10.5mm;justify-content:center;font-size:8.5mm;letter-spacing:.15em}
.date,.issuer,.no{left:83mm;width:66mm;height:6mm;justify-content:center;font-size:4.2mm}
.date{top:204.6mm}.issuer{top:214.3mm;height:10.5mm;font-size:3.8mm;flex-direction:column;align-items:center;justify-content:flex-end;line-height:1.35}
.no{top:233mm;font-family:Georgia,"Yu Mincho",serif;letter-spacing:.08em}
.seal{position:absolute;left:139mm;top:211.5mm;width:16mm;height:16mm;opacity:.88;mix-blend-mode:multiply;transform:rotate(-1.5deg)}
@media print{.tools{display:none}body{background:none}.page{margin:0;box-shadow:none}}</style></head><body>`;
  const tools = `<div class="tools"><b>修了証</b>　${escH(who)}　<a href="/admin/">← 管理ページへ戻る</a><br>${form}${sealForm}${c ? `<p style="margin:8px 0 0">証書番号 ${certNo(c)}・発行日 ${jpDate(c.issued_at)}。<button class="print" onclick="print()">印刷・PDFに保存</button>　印刷の画面で「送信先：PDFに保存」を選ぶとPDFになります（用紙A4・余白なし・背景のグラフィックをオン）。PDFは受講者にメールで送り、紙をご希望の方には印刷して郵送してください。</p>` : "<p style=\"margin:8px 0 0\">お名前を入れて「修了証を作る」を押すと、証書番号と発行日（今日）が決まります。お名前は、あとから直せます（番号と発行日は変わりません）。</p>"}</div>`;
  const page = c ? `<div class="page"><div class="f name"><span>${escH(c.name)}</span></div><div class="f date"><span>${jpDate(c.issued_at)}</span></div><div class="f issuer"><span>株式会社ユーフォリア</span><span>代表取締役　北薗 純子</span></div>${hasSeal ? '<img class="seal" src="/admin/cert/seal" alt="株式会社ユーフォリア之印">' : ""}<div class="f no"><span>${certNo(c)}</span></div></div>` : "";
  return new Response(head + tools + page + "</body></html>", { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
