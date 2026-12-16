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

  // ---- 共鳴スコア（講座 第7章と同じ基準）----
  function judge(c, us) {
    var me = SIGNS[us], out = [];
    var sg = c[2] === "sg" || c[2] === "dc";
    if (sg && c[3] === me[0]) out.push(["あなたの星座", 3]);
    if ((c[2] === "pl" && c[3] === me[2]) || (c[2] === "dc" && c[8] === me[2])) out.push(["あなたの支配星", 2]);
    if (sg && c[3] === SN[tSign]) out.push(["今の太陽星座", 2]);
    var el = c[2] === "el" ? c[3] : sg ? SIGNS[SN.indexOf(c[3])][1] : null;
    if (el && el === me[1]) out.push(["同じエレメント", 1]);
    return out;
  }
  var POS1 = ["今日のメッセージ"], POS3 = ["いまの星回り", "乗り越える課題", "開運の鍵"];

  function cardHTML(c, rev, title, j) {
    var pts = j ? j.reduce(function (a, x) { return a + x[1]; }, 0) : null;
    return '<div class="slot"><button class="card' + (rev ? " rev" : "") + '" data-i="' + ALL.indexOf(c) + '" aria-label="' + esc(c[1]) + 'の詳しい説明"><img src="/' + img(c[0]) + '" alt="" width="600" height="900"></button><div>' +
      (title ? "<h3>" + esc(title) + "</h3>" : "") +
      '<p class="nm">' + esc(c[1]) + (rev === null ? "" : rev ? "（逆位置）" : "（正位置）") + "</p>" +
      '<p class="pill">' + esc(PNAME[c[2]]) + "：" + esc(corr(c)) + "</p>" +
      '<p class="kw">' + esc(rev ? c[5] : c[4]) + "</p>" +
      "<p>" + esc(rev ? c[7] : c[6]) + "</p>" +
      (j ? '<p class="score">共鳴 ' + pts + "点" + (j.length ? "：" + esc(j.map(function (x) { return x[0] + " +" + x[1]; }).join("、")) : "：重なりなし") + "</p>" : "") +
      "</div></div>";
  }

  $("#drawForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("#bd").value; if (!v) return; remember(v);
    var us = signFromDate(v), n = +$("#count").value, useRev = $("#rev").checked;
    var pool = Array.from(ALL.keys()), sum = 0;
    var picks = []; for (var k = 0; k < n; k++) picks.push([pool.splice(rnd(pool.length), 1)[0], useRev && rnd(2) === 1]);
    var pos = n === 1 ? POS1 : POS3;
    $("#spread").innerHTML = '<p class="me">あなたの太陽星座：' + esc(SIGNS[us][0]) + "（" + esc(SIGNS[us][1]) + "のエレメント・支配星 " + esc(SIGNS[us][2]) + "）／ テーマ：" + esc($("#theme").value) + "</p>" +
      picks.map(function (p, k) { var c = ALL[p[0]], j = judge(c, us); sum += j.reduce(function (a, x) { return a + x[1]; }, 0); return cardHTML(c, p[1], (k + 1) + "枚目　" + pos[k], j); }).join("");
    var lv = sum >= 4 ? ["高確度", "カードと星が強く重なっています。この結論を軸に考えてみましょう。"] : sum >= 2 ? ["傾向", "カードと星が部分的に重なっています。流れとして意識し、次の新月前後で見直してみましょう。"] : ["参考", "星との重なりは少なめです。カードのメッセージをヒントとして受け取りましょう。"];
    var t = $("#total"); t.hidden = false;
    t.innerHTML = "<b>合計 " + sum + "点</b>　<strong>" + lv[0] + "</strong>　" + lv[1] + '<br><small>点数のつけ方：あなたの星座と一致 +3、支配星と一致 +2、今の太陽星座と一致 +2、エレメントが同じ +1。4点以上が高確度、2〜3点が傾向です。</small>';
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
      return '<button class="tile" data-i="' + ALL.indexOf(c) + '"><img src="/' + img(c[0]) + '" alt="" loading="lazy" width="600" height="900"><b>' + esc(c[1]) + "</b><small>" + esc(corr(c)) + "</small></button>";
    }).join("") : '<p class="hint">見つかりませんでした。別のことばで探してみてください。</p>';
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
    $("#mineOut").innerHTML =
      '<p class="me">あなたの太陽星座は <b>' + esc(s[0]) + "</b>（" + esc(s[1]) + "のエレメント・支配星 " + esc(s[2]) + "）です。</p>" +
      "<h3>あなたの星座のカード</h3>" + cardHTML(major, null, "", null) +
      (planet ? "<h3>あなたの支配星のカード</h3>" + cardHTML(planet, null, "", null) : "") +
      "<h3>あなたの星座の小アルカナ（誕生日の時期ごと）</h3>" + minors.filter(Boolean).map(function (c) { return cardHTML(c, null, "", null); }).join("") +
      '<p class="hint">太陽星座の境目の日に生まれた方は、生まれた時刻によって星座が変わる場合があります。</p>';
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
        f.reset(); msg.textContent = "ありがとうございました。感想を受け取りました。";
      })
      .catch(function (err) { msg.textContent = err.message + "。時間をおいて、もう一度お試しください。"; })
      .finally(function () { btn.disabled = false; });
  });
})();
