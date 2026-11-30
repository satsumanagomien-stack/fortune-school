// ユーフォリア占術スクール 共通スクリプト
// ・ヘッダー/フッター/サイドバー/前後リンクを差し込む
// ・「読了にする」ボタンで進捗をブラウザに保存（この端末のみ）
(function () {
  "use strict";

  var COURSE = [
    {
      id: "beginner", name: "初級", en: "Beginner", path: "/beginner/",
      lead: "占いの土台をつくるコース。数秘術の運命数、陰陽五行と干支、九星の本命星、タロットの大アルカナと1枚引きまで。",
      lessons: [
        { id: "b1", file: "01", title: "はじめに：占いとの向き合い方", desc: "このスクールの使い方と、鑑定の基本姿勢" },
        { id: "b2", file: "02", title: "数秘術：運命数の出し方と意味", desc: "生年月日から運命数を計算し、1〜9とマスターナンバーを読む" },
        { id: "b3", file: "03", title: "陰陽五行と十干十二支", desc: "四柱推命と氣学に共通する東洋占術の土台" },
        { id: "b4", file: "04", title: "九星氣学：九星と本命星", desc: "九つの星の性質と、本命星の出し方（立春の区切り）" },
        { id: "b5", file: "05", title: "タロット：78枚の構成と大アルカナ", desc: "大アルカナ22枚の意味を、正位置・逆位置で覚える" },
        { id: "b6", file: "06", title: "タロット：1枚引きの実践と初級確認テスト", desc: "問いの立て方、引き方、言葉にする方法" }
      ]
    },
    {
      id: "intermediate", name: "中級", en: "Intermediate", path: "/intermediate/",
      lead: "命式を自分で立てて読めるようになるコース。通変星・十二運・蔵干、年盤と月盤の方位判定、小アルカナと3枚引き。",
      lessons: [
        { id: "i1", file: "01", title: "四柱推命：命式の立て方", desc: "年柱・月柱・日柱・時柱と節入りの考え方" },
        { id: "i2", file: "02", title: "四柱推命：日主と通変星", desc: "十種類の通変星の出し方と意味" },
        { id: "i3", file: "03", title: "四柱推命：十二運・蔵干・五行バランス", desc: "命式の細部を読み、性格の傾向を言葉にする" },
        { id: "i4", file: "04", title: "九星氣学：年盤・月盤と吉凶方位", desc: "飛泊の順番、五黄殺・暗剣殺・破・本命殺の出し方" },
        { id: "i5", file: "05", title: "タロット：小アルカナ56枚", desc: "4つのスート、数札、コートカードの読み方" },
        { id: "i6", file: "06", title: "タロット：3枚引きと中級確認テスト", desc: "状況・課題・助言の読み方、逆位置、相談テーマ別の読み分け" }
      ]
    },
    {
      id: "advanced", name: "上級", en: "Advanced", path: "/advanced/",
      lead: "鑑定者として人に伝えるためのコース。身強身弱と用神、大運、流派の違い、応用スプレッド、統合鑑定と倫理。",
      lessons: [
        { id: "a1", file: "01", title: "四柱推命：身強・身弱と用神", desc: "命式の強弱を判定し、助けになる五行を選ぶ" },
        { id: "a2", file: "02", title: "四柱推命：大運と流年", desc: "10年ごとの運の流れと、その年の巡りを読む" },
        { id: "a3", file: "03", title: "流派と時刻補正", desc: "地方時・真太陽時・早子時・蔵干・方位判定の流派差" },
        { id: "a4", file: "04", title: "タロット：応用スプレッドと物語で読む", desc: "二者択一・ヘキサグラム・ケルト十字の各スプレッド" },
        { id: "a5", file: "05", title: "統合鑑定：複数の占術を一つの言葉に", desc: "四柱推命・数秘・氣学・タロットを組み合わせた鑑定文の作り方" },
        { id: "a6", file: "06", title: "鑑定者の倫理と伝え方・修了課題", desc: "相談の受け方、言ってはいけないこと、修了課題" }
      ]
    }
  ];

  var STORE_KEY = "euphoria-school-progress-v1";

  function loadProgress() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function saveProgress(p) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch (e) { /* 保存できない環境でも表示は続ける */ }
  }

  function el(tag, attrs, html) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (html != null) n.innerHTML = html;
    return n;
  }

  function findLesson(id) {
    for (var i = 0; i < COURSE.length; i++) {
      for (var j = 0; j < COURSE[i].lessons.length; j++) {
        if (COURSE[i].lessons[j].id === id) return { level: COURSE[i], index: j, lesson: COURSE[i].lessons[j], li: i };
      }
    }
    return null;
  }

  function flat() {
    var out = [];
    COURSE.forEach(function (lv) { lv.lessons.forEach(function (l) { out.push({ level: lv, lesson: l }); }); });
    return out;
  }

  function levelStats(lv, prog) {
    var done = lv.lessons.filter(function (l) { return prog[l.id]; }).length;
    return { done: done, total: lv.lessons.length, pct: Math.round(done / lv.lessons.length * 100) };
  }

  // ---- theme ----
  function applyTheme(t) {
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t);
    else document.documentElement.removeAttribute("data-theme");
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem("euphoria-school-theme"); } catch (e) {}
  applyTheme(savedTheme);

  // ---- header / footer ----
  function header(current) {
    var h = el("header", { "class": "site-header" });
    var inner = el("div", { "class": "inner" });
    inner.appendChild(el("a", { "class": "brand", href: "/" }, "ユーフォリア占術スクール<small>EUPHORIA FORTUNE SCHOOL</small>"));
    var nav = el("nav", { "class": "site-nav", "aria-label": "コース" });
    nav.appendChild(el("a", current === "top" ? { href: "/", "aria-current": "page" } : { href: "/" }, "トップ"));
    COURSE.forEach(function (lv) {
      var a = { href: lv.path };
      if (current === lv.id) a["aria-current"] = "page";
      nav.appendChild(el("a", a, lv.name));
    });
    nav.appendChild(el("a", { href: "https://fortune-app.satsuma-nagomien.workers.dev/", target: "_blank", rel: "noopener" }, "占いサイト ↗"));
    inner.appendChild(nav);
    h.appendChild(inner);
    return h;
  }

  function footer() {
    var f = el("footer", { "class": "site-footer" });
    var inner = el("div", { "class": "inner" });
    inner.appendChild(el("span", null, "本スクールの内容は、占いを娯楽・自己理解の参考として学ぶためのものです。© 株式会社ユーフォリア"));
    var btn = el("button", { "class": "theme-toggle", type: "button" }, "表示：自動");
    var order = [null, "light", "dark"], labels = { "null": "自動", light: "ライト", dark: "ダーク" };
    var cur = savedTheme === "light" || savedTheme === "dark" ? savedTheme : null;
    btn.textContent = "表示：" + labels[String(cur)];
    btn.addEventListener("click", function () {
      cur = order[(order.indexOf(cur) + 1) % order.length];
      applyTheme(cur);
      try { if (cur) localStorage.setItem("euphoria-school-theme", cur); else localStorage.removeItem("euphoria-school-theme"); } catch (e) {}
      btn.textContent = "表示：" + labels[String(cur)];
    });
    inner.appendChild(btn);
    f.appendChild(inner);
    return f;
  }

  // ---- lesson page ----
  function setupLesson(main) {
    var found = findLesson(main.getAttribute("data-lesson"));
    if (!found) return;
    var prog = loadProgress();
    var lv = found.level, lesson = found.lesson;

    document.body.insertBefore(header(lv.id), document.body.firstChild);

    // 見出し部分
    var head = el("div", { "class": "lesson-head" });
    head.appendChild(el("p", { "class": "crumb" },
      '<a href="/">トップ</a> › <a href="' + lv.path + '">' + lv.name + '</a> › 第' + (found.index + 1) + '講'));
    var h1 = main.querySelector("h1");
    var hTitle = el("h1", null, '<span class="level-tag lv-' + lv.id + '">' + lv.name + '</span>' + (h1 ? h1.innerHTML : lesson.title));
    if (h1) h1.parentNode.removeChild(h1);
    head.appendChild(hTitle);
    var mins = main.getAttribute("data-minutes");
    head.appendChild(el("p", { "class": "meta" }, "第" + (found.index + 1) + "講 / 全" + lv.lessons.length + "講" + (mins ? "　・　目安 " + mins + " 分" : "")));
    main.insertBefore(head, main.firstChild);

    // レイアウト
    var layout = el("div", { "class": "wrap lesson-layout" });
    main.parentNode.insertBefore(layout, main);

    var side = el("aside", { "class": "sidebar", "aria-label": lv.name + "の講座一覧" });
    side.appendChild(el("h2", null, '<span class="level-tag lv-' + lv.id + '">' + lv.name + '</span>講座一覧'));
    var ol = el("ol");
    lv.lessons.forEach(function (l, i) {
      var attrs = { href: lv.path + l.file };
      if (l.id === lesson.id) attrs["aria-current"] = "page";
      var a = el("a", attrs, '<span class="num">' + (i + 1) + '</span><span>' + l.title + '</span>' +
        (prog[l.id] ? '<span class="done-mark" title="読了">✓</span>' : ""));
      var li = el("li"); li.appendChild(a); ol.appendChild(li);
    });
    side.appendChild(ol);
    var st = levelStats(lv, prog);
    var meter = el("div", { "class": "meter" }, '<span style="width:' + st.pct + '%"></span>');
    side.appendChild(meter);
    side.appendChild(el("p", { "class": "meter-label" }, "読了 " + st.done + " / " + st.total));

    layout.appendChild(side);
    layout.appendChild(main);

    // フッター（読了ボタンと前後リンク）
    var foot = el("div", { "class": "lesson-foot" });
    var btn = el("button", { "class": "complete-btn", type: "button", "aria-pressed": prog[lesson.id] ? "true" : "false" });
    function label() { btn.textContent = prog[lesson.id] ? "✓ 読了済み（取り消す）" : "この講座を読了にする"; }
    label();
    btn.addEventListener("click", function () {
      prog = loadProgress();
      if (prog[lesson.id]) delete prog[lesson.id]; else prog[lesson.id] = Date.now();
      saveProgress(prog);
      btn.setAttribute("aria-pressed", prog[lesson.id] ? "true" : "false");
      label();
      var s = levelStats(lv, prog);
      meter.firstChild.style.width = s.pct + "%";
      side.querySelector(".meter-label").textContent = "読了 " + s.done + " / " + s.total;
      var link = side.querySelector('a[aria-current="page"]');
      var mark = link.querySelector(".done-mark");
      if (prog[lesson.id] && !mark) link.appendChild(el("span", { "class": "done-mark", title: "読了" }, "✓"));
      if (!prog[lesson.id] && mark) mark.parentNode.removeChild(mark);
    });
    foot.appendChild(btn);
    foot.appendChild(el("p", { "class": "meter-label" }, "進捗はこのブラウザにだけ保存されます。"));

    var all = flat();
    var pos = -1;
    all.forEach(function (x, i) { if (x.lesson.id === lesson.id) pos = i; });
    var pager = el("nav", { "class": "pager", "aria-label": "前後の講座" });
    if (pos > 0) {
      var p = all[pos - 1];
      pager.appendChild(el("a", { "class": "prev", href: p.level.path + p.lesson.file }, "<small>← 前の講座（" + p.level.name + "）</small>" + p.lesson.title));
    }
    if (pos < all.length - 1) {
      var n = all[pos + 1];
      pager.appendChild(el("a", { "class": "next", href: n.level.path + n.lesson.file }, "<small>次の講座（" + n.level.name + "）→</small>" + n.lesson.title));
    }
    foot.appendChild(pager);
    main.appendChild(foot);

    document.title = lesson.title + "｜" + lv.name + "｜ユーフォリア占術スクール";
    document.body.appendChild(footer());
  }

  // ---- level index page ----
  function setupLevel(container) {
    var lv = null;
    COURSE.forEach(function (x) { if (x.id === container.getAttribute("data-level")) lv = x; });
    if (!lv) return;
    var prog = loadProgress();
    document.body.insertBefore(header(lv.id), document.body.firstChild);
    var st = levelStats(lv, prog);
    var html = '<p class="crumb"><a href="/">トップ</a> › ' + lv.name + '</p>' +
      '<h1><span class="level-tag lv-' + lv.id + '">' + lv.en + '</span>' + lv.name + 'コース</h1>' +
      '<p>' + lv.lead + '</p>' +
      '<div class="meter"><span style="width:' + st.pct + '%"></span></div>' +
      '<p class="meter-label">読了 ' + st.done + ' / ' + st.total + '</p><ol class="lesson-list">';
    lv.lessons.forEach(function (l, i) {
      html += '<li><a href="' + lv.path + l.file + '"><span class="n">' + (i + 1) + '</span><span><span class="t">' + l.title +
        '</span><span class="d">' + l.desc + '</span></span>' + (prog[l.id] ? '<span class="st">✓ 読了</span>' : '') + '</a></li>';
    });
    html += '</ol>';
    container.innerHTML = html + container.innerHTML;
    document.body.appendChild(footer());
  }

  // ---- top page ----
  function setupTop(container) {
    var prog = loadProgress();
    document.body.insertBefore(header("top"), document.body.firstChild);
    var html = "";
    COURSE.forEach(function (lv) {
      var st = levelStats(lv, prog);
      html += '<article class="level-card lc-' + lv.id + '"><span><span class="level-tag lv-' + lv.id + '">' + lv.en + '</span></span>' +
        '<h3>' + lv.name + 'コース</h3><p>' + lv.lead + '</p><ol>';
      lv.lessons.forEach(function (l) { html += '<li>' + l.title + (prog[l.id] ? ' <span style="color:var(--ok)">✓</span>' : '') + '</li>'; });
      html += '</ol><div class="meter"><span style="width:' + st.pct + '%"></span></div><p class="meter-label">読了 ' + st.done + ' / ' + st.total + '</p>' +
        '<a class="go" href="' + lv.path + '">' + lv.name + 'コースへ →</a></article>';
    });
    container.innerHTML = html;
    document.body.appendChild(footer());
  }

  document.addEventListener("DOMContentLoaded", function () {
    var lesson = document.querySelector("main[data-lesson]");
    var level = document.querySelector("[data-level]");
    var top = document.querySelector("[data-levels]");
    if (lesson) setupLesson(lesson);
    else if (level) setupLevel(level);
    else if (top) setupTop(top);
  });
})();
