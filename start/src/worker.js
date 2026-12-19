// 星札クロスリーディング講座　入口LP（SNS広告から来た人が最初に見るページ）
// 公開アドレスは https://start.euphoria-edu.jp （会社のCloudflareアカウントの入口 Worker「astro-start-gate」が、ここへ中継します）。
// 行動ボタンは1つ（「講座の内容を見る」→ 講座案内ページ https://euphoria-edu.jp/hoshifuda/ ）。
// どの投稿から来たか（utm_*）と、ボタンが押された回数を D1（astro-progress）の start_events 表に記録します。
// 個人を特定する情報（IPアドレス・メールアドレスなど）は記録しません。

const PUBLIC_ORIGIN = "https://start.euphoria-edu.jp";
const DEST = "https://euphoria-edu.jp/hoshifuda/";
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content"];

function viaGate(request) {
  return request.headers.get("cf-worker") === "euphoria-edu.jp";
}

function utmOf(url) {
  const u = {};
  for (const k of UTM) u[k] = (url.searchParams.get(k) || "").replace(/[^\w.-]/g, "").slice(0, 60);
  return u;
}

async function record(env, kind, u) {
  if (!env.DB) return;
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS start_events (at INTEGER, kind TEXT, source TEXT, medium TEXT, campaign TEXT, content TEXT)").run();
    await env.DB.prepare("INSERT INTO start_events (at, kind, source, medium, campaign, content) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
      .bind(Date.now(), kind, u.utm_source, u.utm_medium, u.utm_campaign, u.utm_content).run();
  } catch {}
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (env.GATE_ON === "1" && !viaGate(request)) {
      return Response.redirect(PUBLIC_ORIGIN + url.pathname + url.search, 302);
    }

    // 行動ボタン：記録してから講座案内ページへ（目印 utm_* を引きつぐ）
    if (url.pathname === "/go") {
      const u = utmOf(url);
      ctx.waitUntil(record(env, "click", u));
      const to = new URL(DEST);
      for (const k of UTM) if (u[k]) to.searchParams.set(k, u[k]);
      if (!u.utm_source) { to.searchParams.set("utm_source", "start"); to.searchParams.set("utm_medium", "referral"); }
      return new Response(null, { status: 302, headers: { Location: to.toString(), "Cache-Control": "no-store" } });
    }

    const res = await env.ASSETS.fetch(request);
    // ページが開かれた回数（トップページのみ）
    if (url.pathname === "/" && request.method === "GET" && res.ok) ctx.waitUntil(record(env, "view", utmOf(url)));
    const out = new Response(res.body, res);
    out.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    out.headers.set("X-Content-Type-Options", "nosniff");
    return out;
  },
};
