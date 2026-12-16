// 星札アプリ（モニター版）
// ログインなしで開ける公開ページ。リンクは LP に載せず、選んだ人にだけ送る。
// 感想は D1（astro-progress）の feedback 表に入り、本講座の管理ページ /admin/ で読める。

const FIELDS = { name: 40, age: 10, exp: 30, used: 60, clear: 1, again: 1, good: 1000, want: 1000, course: 20, price: 20, email: 120, publish: 10, news: 1 };
const POLICY = "2026-12-17"; // 同意してもらったプライバシーポリシー・利用規約の版

// 公開アドレスは https://monitor.euphoria-edu.jp （会社のCloudflareアカウントの入口 Worker「astro-monitor-gate」が、ここへ中継します）。
// 入口からの中継には、Cloudflare が「CF-Worker: euphoria-edu.jp」をつけます。それ以外の直接のアクセスは、公開アドレスへ移します。
const PUBLIC_ORIGIN = "https://monitor.euphoria-edu.jp";

function viaGate(request) {
  return request.headers.get("cf-worker") === "euphoria-edu.jp";
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (env.GATE_ON === "1" && !viaGate(request)) {
      return Response.redirect(PUBLIC_ORIGIN + url.pathname + url.search, 302);
    }
    if (url.pathname === "/api/feedback") {
      if (request.method !== "POST") return json({ ok: false }, 405);
      return feedback(request, env);
    }
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
    out.headers.set("Referrer-Policy", "same-origin");
    return out;
  },
};

async function feedback(request, env) {
  if (!env.DB) return json({ ok: false, error: "準備中です" }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, error: "送信内容を読み取れませんでした" }, 400); }
  if (body.website) return json({ ok: true }); // ロボット対策（見えない欄に入力があれば保存しない）
  const row = {};
  for (const [k, max] of Object.entries(FIELDS)) row[k] = String(body[k] || "").trim().slice(0, max);
  if (!row.age || !row.exp || !/^[1-5]$/.test(row.clear) || !/^[1-5]$/.test(row.again) || !/^(紹介可|紹介不可)$/.test(row.publish)) return json({ ok: false, error: "必須の項目を選んでください" }, 400);
  if (body.adult !== "1") return json({ ok: false, error: "18歳以上の方のみご参加いただけます" }, 400);
  if (body.agree !== "1") return json({ ok: false, error: "プライバシーポリシーと利用規約への同意が必要です" }, 400);
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) return json({ ok: false, error: "メールアドレスの形を確かめてください" }, 400);
  if (row.news === "1" && !row.email) return json({ ok: false, error: "講座のご案内を受け取るには、メールアドレスを書いてください" }, 400);

  // 同じ接続元からの連続送信を抑える（1時間に5件まで）
  const ip = (viaGate(request) && request.headers.get("x-gate-ip")) || request.headers.get("CF-Connecting-IP") || "";
  const key = await hash(ip);
  const since = Date.now() - 3600e3;
  const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM feedback WHERE ip = ?1 AND at > ?2").bind(key, since).first())?.n || 0;
  if (n >= 5) return json({ ok: false, error: "短い時間に何度も送信されています" }, 429);

  const ins = await env.DB.prepare("INSERT INTO feedback (at, ip, name, age, exp, used, clear, again, good, want, course, price, email, publish, agreed, news) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)")
    .bind(Date.now(), key, row.name, row.age, row.exp, row.used, +row.clear, +row.again, row.good, row.want, row.course, row.price, row.email, row.publish, POLICY, row.news === "1" ? 1 : 0).run();
  // 受付番号（削除・訂正のお申し出のときに使っていただく）
  const id = ins.meta?.last_row_id || "";
  return json({ ok: true, id });
}

// 接続元はそのまま保存せず、連続送信の判定にだけ使う短い値にする
async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hoshifuda:" + s));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
