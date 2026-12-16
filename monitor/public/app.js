// 星札アプリ（モニター版）
// data.js の SIGNS / SN / M / MI / ALL / signOf / corr / PNAME / img を使います。
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rnd = function (n) { var a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };

  // ---- タブ ----
  var tabs = document.querySelectorAll("[data-tab]");
  function show(id) {
    tabs.forEach(function (b) { b.setAttribute("aria-selected", b.dataset.tab === id ? "true" : "false"); });
    document.querySelectorAll(".panel").forEach(function (p) { p.hidden = p.id !== id; });
    if (history.replaceState) history.replaceState(null, "", "#" + id);
  }
  tabs.forEach(function (b) { b.addEventListener("click", function () { show(b.dataset.tab); }); });
  if (/^#(draw|dict|mine|voice)$/.test(location.hash)) show(location.hash.slice(1));

  // ---- 今日の星 ----
  var today = new Date();
  var tSign = signOf(today.getMonth() + 1, today.getDate());
  var age = (((today - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588853 + 29.530588853) % 29.530588853;
  var phase = age < 1.85 ? "新月" : age < 5.5 ? "三日月" : age < 9.2 ? "上弦の月" : age < 12.9 ? "十三夜" : age < 16.6 ? "満月" : age < 20.3 ? "十六夜〜寝待月" : age < 24 ? "下弦の月" : age < 27.7 ? "有明月" : "新月前";
  $("#now").textContent = "今日の星：太陽は" + SN[tSign] + "／月齢 " + age.toFixed(1) + "（" + phase + "）";

  // 生年月日は端末に覚えておく（送信しない）
  var saved = ""; try { saved = localStorage.getItem("hb-bd") || ""; } catch (e) {}
  if (saved) { $("#bd").value = saved; $("#bd2").value = saved; }
  function remember(v) { try { localStorage.setItem("hb-bd", v); } catch (e) {} }
  function signFromDate(v) { var p = v.split("-").map(Number); return signOf(p[1], p[2]); }
  var thumb = function (n) { return "cards/s/" + String(n).padStart(2, "0") + ".webp"; };

  // 生年月日を端末から消す
  $("#forget").addEventListener("click", function () {
    try { localStorage.removeItem("hb-bd"); } catch (e) {}
    $("#bd").value = ""; $("#bd2").value = "";
    this.textContent = "消しました（この端末には残っていません）";
  });

  // ---- カードのエレメント（惑星だけのカードは持たない）----
  function elOf(c) {
    if (c[2] === "el") return c[3];
    if (c[2] === "sg" || c[2] === "dc") return SIGNS[SN.indexOf(c[3])][1];
    return null;
  }

  // ---- 共鳴スコア（講座 第7章と同じ基準）----
  function judge(c, us) {
    var me = SIGNS[us], out = [];
    var sg = c[2] === "sg" || c[2] === "dc";
    if (sg && c[3] === me[0]) out.push(["カードの星座（" + c[3] + "）＝あなたの星座", 3]);
    if (c[2] === "pl" && c[3] === me[2]) out.push(["カードの惑星（" + c[3] + "）＝あなたの支配星", 2]);
    if (c[2] === "dc" && c[8] === me[2]) out.push(["カードのデカンの惑星（" + c[8] + "）＝あなたの支配星", 2]);
    if (sg && c[3] === SN[tSign]) out.push(["カードの星座（" + c[3] + "）＝今日の太陽星座", 2]);
    var el = elOf(c);
    if (el && el === me[1]) out.push(["カードのエレメント（" + el + "）＝あなたのエレメント", 1]);
    return out;
  }
  var POS1 = ["今日のメッセージ"], POS3 = ["いまの星回り", "乗り越える課題", "開運の鍵"];

  // ---- テーマごとの読み（主文）----
  var THEME = {
    "恋愛・パートナーシップ": { scene: "相手との関わり方", el: {
      "火": ["自分から声をかける、誘うなど、気持ちを行動で示すと流れが動きます。", "勢いで押しすぎていないか、相手のペースも確かめましょう。"],
      "水": ["相手の気持ちに寄り添い、自分の本音も素直に伝えると距離が縮まります。", "察してほしいと待つより、気持ちを言葉にして確かめましょう。"],
      "風": ["こまめな会話やメッセージが、関係を軽やかに育てます。", "頭の中で考えすぎず、相手と実際に話して確かめましょう。"],
      "地": ["約束を守る、会う時間をつくるなど、小さな積み重ねが信頼になります。", "安定にこだわりすぎて、気持ちの動きを見落としていないか振り返りましょう。"] } },
    "仕事・キャリア": { scene: "仕事の進め方", el: {
      "火": ["自分から手を挙げて動くと、評価やチャンスにつながります。", "焦って進めず、段取りと周りとの足並みを確かめましょう。"],
      "水": ["周りの人の気持ちをくみ取ると、チームの流れがよくなります。", "気分で判断していないか、事実を確かめてから決めましょう。"],
      "風": ["情報を集め、考えを言葉にして共有すると前に進みます。", "話し合いが空回りしていないか、決めることを一つに絞りましょう。"],
      "地": ["目の前の作業を着実に仕上げることが、確かな成果になります。", "慎重になりすぎて動けなくなっていないか、小さく一歩を踏み出しましょう。"] } },
    "お金・豊かさ": { scene: "お金の使い方・増やし方", el: {
      "火": ["学びや挑戦への前向きな出費が、あとで実りになります。", "勢いの買い物や投資は、一晩おいてから決めましょう。"],
      "水": ["人とのご縁やつながりから、豊かさが巡ってきます。", "気分でお金を使っていないか、使い道を書き出してみましょう。"],
      "風": ["情報を比べて賢く選ぶことで、得をします。", "うまい話に振り回されないよう、確かめてから動きましょう。"],
      "地": ["家計の見直しやコツコツ貯めることが、確かな土台になります。", "守ることにとらわれすぎず、必要なところには使いましょう。"] } },
    "人間関係": { scene: "周りの人との関わり", el: {
      "火": ["自分から誘う・声をかけることで、関係が明るく広がります。", "言い方が強くなっていないか、ひと呼吸おいて話しましょう。"],
      "水": ["相手の気持ちに耳を傾けると、信頼が深まります。", "相手に合わせすぎて疲れていないか、自分の気持ちも大切に。"],
      "風": ["気軽な会話や情報交換が、よいつながりを運んできます。", "うわさや言葉の行き違いに注意し、本人に直接確かめましょう。"],
      "地": ["約束を守る、手を貸すなど、誠実な行動が信頼になります。", "決まった付き合い方にこだわらず、新しい関わり方も試しましょう。"] } },
    "全体運": { scene: "毎日の過ごし方", el: {
      "火": ["やりたいことに素直に手を伸ばすと、運が動きます。", "急ぎすぎず、休む時間も予定に入れましょう。"],
      "水": ["心が満たされることを大切にすると、流れが整います。", "気持ちの波に流されず、落ち着ける時間をつくりましょう。"],
      "風": ["新しい情報や人との会話が、よいきっかけを運びます。", "考えすぎて動けないときは、一つだけ決めて試しましょう。"],
      "地": ["生活のリズムを整え、足元を固めることが開運の鍵です。", "変化を怖がりすぎず、小さな変化を楽しみましょう。"] } }
  };
  function themeText(c, rev, theme) {
    var t = THEME[theme] || THEME["全体運"], kw = (rev ? c[5] : c[4]).split("・")[0], el = elOf(c);
    var head = theme + "では、" + (rev ? "「" + kw + "」に気をつけたいとき。" : "「" + kw + "」が今のテーマです。");
    var tail = el ? t.el[el][rev ? 1 : 0] : (rev ? t.scene + "を、このカードの視点で一度見直してみましょう。" : t.scene + "に、このカードの力を生かすときです。");
    return head + tail;
  }

  function cardHTML(c, rev, title, j, theme, mark) {
    var pts = j ? j.reduce(function (a, x) { return a + x[1]; }, 0) : null;
    var base = c[0] <= 21 ? (rev ? c[7] : c[6]) : null; // 大アルカナはカード本来のメッセージも添える
    return '<div class="slot' + (mark ? " mark" : "") + '"><button class="card' + (rev ? " rev" : "") + '" data-i="' + ALL.indexOf(c) + '" aria-label="' + esc(c[1]) + 'の詳しい説明"><img src="/' + thumb(c[0]) + '" alt="" width="300" height="450"></button><div>' +
      (mark ? '<p class="markl">' + esc(mark) + "</p>" : "") +
      (title ? "<h3>" + esc(title) + "</h3>" : "") +
      '<p class="nm">' + esc(c[1]) + (rev === null || rev === undefined ? "" : rev ? "（逆位置）" : "（正位置）") + "</p>" +
      '<p class="pill">' + esc(PNAME[c[2]]) + "：" + esc(corr(c)) + "</p>" +
      '<p class="kw">' + esc(rev ? c[5] : c[4]) + "</p>" +
      (theme ? "<p>" + esc(themeText(c, rev, theme)) + "</p>" + (base ? '<p class="base">カード本来のメッセージ：' + esc(base) + "</p>" : "")
             : "<p>" + esc(rev ? c[7] : c[6]) + "</p>") +
      (j ? '<p class="score">共鳴 ' + pts + "点" + (j.length ? "：" + esc(j.map(function (x) { return x[0] + " +" + x[1]; }).join("、")) : "（重なりなし）") + "</p>" : "") +
      "</div></div>";
  }

  // 今日の1枚：日付と生年月日から決まるので、同じ日は何度引いても同じカード
  function seeded(str) {
    var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  }
  function ymd(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

  $("#drawForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#bd").value; if (!v) return; remember(v);
    var us = signFromDate(v), n = +$("#count").value, useRev = $("#rev").checked, theme = $("#theme").value;
    var pool = Array.from(ALL.keys()), sum = 0, picks = [];
    if (n === 1) {
      var r = seeded(ymd(new Date()) + "|" + v);
      picks.push([pool[Math.floor(r() * pool.length)], useRev && r() < 0.5]);
    } else {
      for (var k = 0; k < n; k++) picks.push([pool.splice(rnd(pool.length), 1)[0], useRev && rnd(2) === 1]);
    }
    var pos = n === 1 ? POS1 : POS3;
    $("#spread").innerHTML = '<p class="me">あなたの太陽星座：' + esc(SIGNS[us][0]) + "（" + esc(SIGNS[us][1]) + "のエレメント・支配星 " + esc(SIGNS[us][2]) + "）／ テーマ：" + esc(theme) + "</p>" +
      (n === 1 ? '<p class="hint">今日の1枚は、日付と生年月日で決まります。今日は何度引いても同じカードです。テーマを変えると、同じカードをそのテーマで読みます。また明日引いてみてください。</p>' : "") +
      picks.map(function (p, k) { var c = ALL[p[0]], j = judge(c, us); sum += j.reduce(function (a, x) { return a + x[1]; }, 0); return cardHTML(c, p[1], (k + 1) + "枚目　" + pos[k], j, theme); }).join("");
    var lv = sum >= 4 ? ["高確度", "カードと星が強く重なっています。この結論を軸に考えてみましょう。"] : sum >= 2 ? ["傾向", "カードと星が部分的に重なっています。流れとして意識し、次の新月前後で見直してみましょう。"] : ["参考", "星との重なりは少なめです。カードのメッセージをヒントとして受け取りましょう。"];
    var t = $("#total"); t.hidden = false;
    t.innerHTML = "<b>合計 " + sum + "点</b>　<strong>" + lv[0] + "</strong>　" + lv[1] +
      "<br><small>点数のつけ方（1枚ごとに足して合計します）：カードの星座があなたの星座と同じ +3／カードの惑星（小アルカナはデカンの惑星）があなたの支配星と同じ +2／カードの星座が今日の太陽星座（" + esc(SN[tSign]) + "）と同じ +2／カードのエレメントがあなたのエレメントと同じ +1。惑星だけに対応するカードには、エレメントの加点はありません。合計4点以上を「高確度」、2〜3点を「傾向」、0〜1点を「参考」としています。点数は星との重なりの目安で、当たる確率ではありません。</small>";
    $("#spread").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // ---- カード辞典 ----
  var filter = "all";
  function text(c) { return [c[1], c[3], c[8] || "", c[4], c[5], PNAME[c[2]], corr(c)].join(" "); }
  function renderGrid() {
    var q = $("#q").value.trim();
    var list = ALL.filter(function (c) {
      if (filter === "major" && c[0] > 21) return false;
      if (filter !== "all" && filter !== "major" && c[1].indexOf(filter) !== 0) return false;
      return !q || text(c).indexOf(q) >= 0;
    });
    $("#grid").innerHTML = list.length ? list.map(function (c) {
      return '<button class="tile" data-i="' + ALL.indexOf(c) + '"><img src="/' + thumb(c[0]) + '" alt="" loading="lazy" width="300" height="450"><b>' + esc(c[1]) + "</b><small>" + esc(corr(c)) + "</small></button>";
    }).join("") : '<p class="hint empty">見つかりませんでした。別のことばで探してみてください。</p>';
  }
  $("#q").addEventListener("input", renderGrid);
  document.querySelectorAll("#filters button").forEach(function (b) {
    b.addEventListener("click", function () {
      filter = b.dataset.f;
      document.querySelectorAll("#filters button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      renderGrid();
    });
  });
  renderGrid();

  // ---- 詳細（どのカードも押すと開く）----
  var modal = $("#modal");
  function openCard(i) {
    var c = ALL[i];
    var rel = [];
    if (c[2] === "sg" || c[2] === "dc") {
      var s = SIGNS[SN.indexOf(c[3])];
      var major = M.find(function (x) { return x[2] === "sg" && x[3] === s[0]; });
      rel.push(s[0] + "：" + s[1] + "のエレメント・支配星 " + s[2]);
      rel.push(s[0] + "の仲間のカード：" + major[1] + "、" + [s[3][0], s[4][0], s[5][0]].map(function (x) { return x.replace(/(\D+)(\d+)/, "$1の$2"); }).join("・"));
    } else if (c[2] === "pl") {
      var signs = SIGNS.filter(function (s) { return s[2] === c[3]; }).map(function (s) { return s[0]; });
      if (signs.length) rel.push(c[3] + "が支配する星座：" + signs.join("・"));
    }
    $("#modalBody").innerHTML = '<div class="detail"><img src="/' + img(c[0]) + '" alt="' + esc(c[1]) + '" width="600" height="900"><div>' +
      "<h3>" + esc(c[1]) + "</h3><p class=\"pill\">" + esc(PNAME[c[2]]) + "：" + esc(corr(c)) + "</p>" +
      "<h4>正位置　" + esc(c[4]) + "</h4><p>" + esc(c[6]) + "</p>" +
      "<h4>逆位置　" + esc(c[5]) + "</h4><p>" + esc(c[7]) + "</p>" +
      (rel.length ? "<h4>星とのつながり</h4><ul>" + rel.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") + "</ul>" : "") +
      "</div></div>";
    modal.hidden = false;
    modal.querySelector(".close").focus();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-i]");
    if (b) { openCard(+b.dataset.i); return; }
    if (e.target === modal || e.target.closest(".close")) modal.hidden = true;
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") modal.hidden = true; });

  // ---- あなたのカード ----
  $("#mineForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#bd2").value; if (!v) return; remember(v);
    var us = signFromDate(v), s = SIGNS[us];
    var major = M.find(function (x) { return x[2] === "sg" && x[3] === s[0]; });
    var planet = M.find(function (x) { return x[2] === "pl" && x[3] === s[2]; });
    var minors = [3, 4, 5].map(function (k) { return MI.find(function (x) { return x[1] === s[k][0].replace(/(\D+)(\d+)/, "$1の$2"); }); });
    // 星座の期間を約10日ずつ3つに分けた「デカン」。誕生日がどれに入るかを出す（日付は目安）
    var p = v.split("-").map(Number), Y = 2001, st = START[us], nx = START[(us + 1) % 12];
    var d0 = new Date(Y, st[0] - 1, st[1]), dEnd = new Date(Y, nx[0] - 1, nx[1] - 1);
    if (dEnd < d0) dEnd.setFullYear(Y + 1);
    var b = new Date(Y, p[1] - 1, Math.min(p[2], p[1] === 2 ? 28 : 31)); if (b < d0) b.setFullYear(Y + 1);
    var off = Math.round((b - d0) / 864e5), mine = off < 10 ? 0 : off < 20 ? 1 : 2;
    var md = function (d) { return (d.getMonth() + 1) + "月" + d.getDate() + "日"; };
    var range = function (k) { var a = new Date(d0); a.setDate(a.getDate() + 10 * k); var z = k < 2 ? new Date(d0) : dEnd; if (k < 2) z.setDate(z.getDate() + 10 * k + 9); return md(a) + "〜" + md(z) + "ごろ"; };
    $("#mineOut").innerHTML =
      '<p class="me">あなたの太陽星座は <b>' + esc(s[0]) + "</b>（" + esc(s[1]) + "のエレメント・支配星 " + esc(s[2]) + "）です。</p>" +
      "<h3>あなたの星座のカード</h3>" + cardHTML(major, null, "", null) +
      (planet ? "<h3>あなたの支配星のカード</h3>" + cardHTML(planet, null, "", null) : "") +
      "<h3>あなたの小アルカナ</h3><p class=\"hint\">" + esc(s[0]) + "の期間を約10日ずつ3つに分けると、それぞれに小アルカナが1枚ずつ対応します。あなたの誕生日（" + p[1] + "月" + p[2] + "日）は、印のついた1枚の時期です。</p>" +
      minors.map(function (c, k) { return c ? cardHTML(c, null, range(k), null, null, k === mine ? "★ あなたの誕生日の1枚" : "") : ""; }).join("") +
      '<p class="hint">このアプリは生年月日だけで太陽星座を出す簡易判定です。出生時刻・出生地を使う月星座やアセンダントは見ていません。星座の境目の日やその前後に生まれた方は、生まれた年や時刻によって星座や時期が変わる場合があります。</p>';
  });

  // ---- 感想を送る ----
  $("#voiceForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.target, btn = f.querySelector("button[type=submit]"), msg = $("#voiceMsg");
    var fd = new FormData(f), body = {};
    fd.forEach(function (v, k) { body[k] = body[k] ? body[k] + "、" + v : v; });
    btn.disabled = true; msg.textContent = "送信しています…";
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return [r.ok, j]; }); })
      .then(function (x) {
        if (!x[0] || !x[1].ok) throw new Error(x[1].error || "送信できませんでした");
        var withMail = !!body.email;
        f.reset(); msg.textContent = "ありがとうございました。感想を受け取りました。" + (withMail ? "特典の体験講座のご案内を、数日以内にメールでお送りします。" : "") + (x[1].id ? "受付番号は「" + x[1].id + "」です（消去や訂正をご希望のときにお知らせください）。" : "");
      })
      .catch(function (err) { msg.textContent = err.message + "。時間をおいて、もう一度お試しください。"; })
      .finally(function () { btn.disabled = false; });
  });
})();
