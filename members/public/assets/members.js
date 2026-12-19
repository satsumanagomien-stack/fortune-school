// 星札クロスリーディング講座 受講ページ共通スクリプト
// ・ヘッダー／サイドバー／前後リンクを差し込む
// ・<div class="video" data-l="キー"> に動画を表示（ログイン中のメールアドレスを透かしで重ねる）
// ・本講座の章ページ（/course/chapter.html?c=番号）を CH のデータから組み立てる
(function () {
  "use strict";

  var LP = "https://euphoria-edu.jp/hoshifuda/"; // 講座案内ページ（会社ホームページ）

  var TRIAL = [
    { href: "/trial/01.html", t: "はじめに：タロットと星はなぜ組み合わせられるのか" },
    { href: "/trial/02.html", t: "大アルカナ22枚と星の対応" },
    { href: "/trial/03.html", t: "体験ワーク：1枚引きを星で照らす" }
  ];

  // 本講座 全8章。各レッスン：[タイトル, 要点の配列, ワーク]。1章の1〜3は体験コースのページを使う
  var CH = [
    { t: "二つの体系の地図", d: "タロット78枚の構造と占星術の全体像", ls: [
      ["はじめに：タロットと星はなぜ組み合わせられるのか", "/trial/01.html"],
      ["大アルカナ22枚と星の対応", "/trial/02.html"],
      ["体験ワーク：1枚引きを星で照らす", "/trial/03.html"],
      ["小アルカナ56枚の構造とエレメント", ["4つのスートは4エレメント：ワンド＝火、カップ＝水、ソード＝風、ペンタクル＝地", "エースはエレメントの「種」、2〜10は育ち方の段階、コートカードは「人」を表す", "大アルカナが人生の大きな流れ、小アルカナは日々の具体的な場面を映す"], "手元のデッキを4スートに分け、各スートの絵に共通する色・持ち物・景色を書き出しましょう。"],
      ["コートカード16枚と季節", ["ペイジ＝学ぶ人、ナイト＝動く人、クイーン＝育てる人、キング＝治める人", "クイーン・キング・ナイトは、それぞれの星座の季節に対応する（第4章で詳しく扱う）", "相談者本人か、相手か、状況の擬人化か、の3通りで読み分ける"], "身近な人を3人選び、どのコートカードに近いかを理由とともに書きましょう。"],
      ["第1章 確認テスト", ["大アルカナの対応は「エレメント3・惑星7・星座12」", "スートとエレメントの組み合わせ", "大アルカナと小アルカナの役割の違い"], "テキストを見ずに、22枚の対応を紙に書き出してみましょう。8割書ければ合格です。"]
    ]},
    { t: "星の基本語彙", d: "12星座・10天体・12ハウス", ls: [
      ["エレメントとクオリティで12星座を読む", ["火・地・風・水 × 活動・不動・柔軟 の掛け合わせで12星座ができている", "例：牡羊座＝火の活動宮＝「始める火」、獅子座＝火の不動宮＝「燃やし続ける火」", "丸暗記ではなく、2つの性質の組み合わせで説明できるようにする"], "12星座それぞれを「○○な△△」（例：始める火）の形で一言にまとめましょう。"],
      ["10天体は登場人物", ["太陽＝意志・人生の目的、月＝感情・素の自分", "水星＝知性と言葉、金星＝愛と楽しみ、火星＝行動と闘争心", "木星＝拡大と幸運、土星＝試練と責任、天王星・海王星・冥王星＝世代の変化"], "自分の一日を振り返り、どの天体の働きが強かったかを3つ挙げましょう。"],
      ["12ハウスは舞台", ["1ハウス＝自分、2＝お金、3＝学び・近所、4＝家庭", "5＝恋愛・創造、6＝仕事・健康、7＝パートナー、8＝共有財産・深い絆", "9＝旅・思想、10＝社会的地位、11＝仲間・未来、12＝潜在意識"], "今の悩みを1つ選び、それがどのハウスのテーマかを判定しましょう。"],
      ["天体×星座×ハウスで一文を作る", ["「天体（誰が）が、星座（どのように）、ハウス（どこで）働く」と読む", "例：金星・蟹座・10ハウス＝愛情が、守り育てるように、仕事の場で発揮される", "この一文の型が、あとでカードと照らし合わせるときの土台になる"], "例文の型を使って、3つの組み合わせを自由に作文しましょう。"],
      ["アスペクトの基本5種", ["0度（合）＝融合、60度（セクスタイル）＝協力、90度（スクエア）＝葛藤と成長", "120度（トライン）＝調和、180度（オポジション）＝対立と気づき", "ハードアスペクトは「悪い」ではなく「動きを生む力」"], "身近な人間関係を1つ選び、どのアスペクトに近いかを考えましょう。"],
      ["第2章 確認テスト", ["12星座のエレメントとクオリティ", "10天体とハウスの意味", "アスペクト5種"], "確認テストに答え、間違えたところを第2章の該当レッスンで見直しましょう。"]
    ]},
    { t: "数札とデカン", d: "小アルカナ40枚を星で読む", ls: [
      ["数の意味：1から10の段階", ["1＝始まり、2＝選択と均衡、3＝成長、4＝安定", "5＝揺らぎ、6＝調和、7＝試練と工夫、8＝変化と力", "9＝完成間近、10＝完成と次への移行"], "1〜10を「物語の段階」として自分の言葉で書き直しましょう。"],
      ["デカンとは：星座を10度ずつ3つに分ける", ["1つの星座（30度）を3つに分けた区切りがデカン。全部で36", "2〜10の数札36枚が、36のデカンにちょうど1枚ずつ対応する", "牡羊座の始まり（春分）から、火星→太陽→金星…の順に支配星が並ぶ"], "対応表を見ながら、自分の太陽星座の3枚を探しましょう。"],
      ["火と地の数札を読む", ["ワンド（火）：牡羊座・獅子座・射手座のデカン", "ペンタクル（地）：牡牛座・乙女座・山羊座のデカン", "例：ワンドの3＝牡羊座の太陽＝始めた計画が広がり始める"], "ワンドとペンタクルから3枚ずつ選び、星の対応から意味を導きましょう。"],
      ["風と水の数札を読む", ["ソード（風）：双子座・天秤座・水瓶座のデカン", "カップ（水）：蟹座・蠍座・魚座のデカン", "例：カップの9＝魚座の木星＝満ち足りる、願いがかなう"], "ソードとカップから3枚ずつ選び、星の対応から意味を導きましょう。"],
      ["エースと10：始まりと終わり", ["エースは各エレメントの純粋な力（デカンを持たない）", "10は星座の最後のデカン。完成と、次の星座への橋渡し", "エースと10が同時に出たら「1つのサイクルの始まりと終わり」を読む"], "エースと10を並べ、4つのスートで「始まりと終わり」の物語を作りましょう。"],
      ["第3章 確認テスト", ["数の意味", "36デカンと支配星", "スートとエレメント"], "ランダムに数札を5枚引き、暗記に頼らず星の対応から意味を説明しましょう。"]
    ]},
    { t: "コートカードと人物", d: "16枚を性格・年齢・時期で読む", ls: [
      ["4つの階級の役割", ["ペイジ＝学ぶ・知らせ、ナイト＝動く・変化", "クイーン＝受け止める・育てる、キング＝決める・治める", "年齢ではなく「成熟度」として読むと外れにくい"], "4つの階級を、職場の役割にたとえて説明しましょう。"],
      ["コートカードと星座の季節", ["キング・クイーン・ナイトは、それぞれ星座の境目（季節）を受け持つ", "例：ワンドのクイーン＝魚座の終わり〜牡羊座のはじめ", "時期の質問で出たコートカードは、その季節を示すヒントになる"], "16枚のうち、自分の誕生日の季節にあたるカードを探しましょう。"],
      ["人物像を描写する", ["外見ではなく、話し方・決め方・大切にしているもので描写する", "スート（エレメント）×階級で性格の核ができる", "例：ソードのキング＝風×治める＝論理的で公平な決断者"], "16枚すべてを「○○な人」と一言で描写しましょう。"],
      ["相手の気持ちを読む", ["恋愛・人間関係の質問では、コートカード＝相手の今の在り方", "正位置＝その性質が健全に出ている、逆位置＝出すぎ・足りない", "相手を決めつけず「今はこう見えている」と伝える"], "身近な人を思い浮かべて1枚引き、どう伝えるかを文章にしましょう。"],
      ["自分自身を表すカードを決める", ["自分の太陽星座の季節にあたるコートカード", "エレメントのバランスから自分の「核のスート」を決める", "鑑定の最初に置く「相談者カード」として使える"], "自分を表すコートカードを1枚決め、理由を3つ書きましょう。"],
      ["第4章 確認テスト", ["階級の役割", "コートカードと季節", "人物描写"], "コートカードを3枚引き、それぞれの人物像を1分で説明しましょう。"]
    ]},
    { t: "出生図とパーソナルカード", d: "太陽・月・ASCの三本柱", ls: [
      ["出生図の出し方", ["必要なもの：生年月日、出生時刻、出生地", "無料の出生図作成サイトで、太陽・月・ASC（上昇宮）の星座を確認する", "出生時刻が分からない場合は、太陽と月（だいたいの位置）だけで読む"], "自分の出生図を作成し、太陽・月・ASCの星座を書き出しましょう。"],
      ["太陽：人生の目的", ["太陽星座＝その人が人生で育てていく中心のテーマ", "太陽星座に対応する大アルカナが「目的のカード」", "例：太陽が獅子座＝力のカード＝優しさで人を導く"], "自分の太陽星座のカードの絵をよく見て、気づいたことを5つ書きましょう。"],
      ["月：心の素顔", ["月星座＝安心するもの、感情の動き方", "月星座に対応する大アルカナが「心のカード」", "太陽と月のカードが違う性質なら、その間の揺れが悩みの源になりやすい"], "太陽のカードと月のカードを並べ、2枚の関係を文章にしましょう。"],
      ["ASC：人からの見え方", ["ASC（上昇宮）＝第一印象、行動の入り口", "ASCに対応する大アルカナが「仮面のカード」", "出生時刻が必要。分からなければ省略する"], "家族や友人に自分の第一印象を聞き、ASCのカードと比べましょう。"],
      ["三本柱をカードで並べる", ["太陽・月・ASCの3枚を並べたものが「素質カード」", "3枚のエレメントの偏りから、得意と苦手が分かる", "鑑定の冒頭で示すと、相談者の信頼を得やすい"], "家族1人の素質カードを作り、3分で説明してみましょう。"],
      ["第5章 確認テスト", ["出生図の基本", "太陽・月・ASCの意味", "素質カードの作り方"], "練習相手の素質カードを作り、要約を5行で書きましょう。"]
    ]},
    { t: "時を読む", d: "トランジット・月相・周期", ls: [
      ["今の太陽星座：1か月の空気", ["太陽は約1か月で1つの星座を進む", "今の太陽星座のカードが「今月の空気」を表す", "例：太陽が射手座の時期＝節制のカード＝ほどよく混ぜ、広げる"], "今月の太陽星座のカードを確認し、今月の過ごし方を一文にしましょう。"],
      ["月相：2週間単位のリズム", ["新月＝始める、上弦＝調整する、満月＝結果を見る、下弦＝手放す", "「いつ動くか」は、次の新月から満月までの2週間で示すと具体的", "月相は毎月くり返すので、何度でも検証できる"], "次の新月と満月の日付を調べ、手帳に書き込みましょう。"],
      ["木星と土星：人生の節目", ["木星は約12年で1周＝チャンスの巡り", "土星は約29年で1周＝責任と成長の節目（サターンリターン）", "大きな人生相談では、木星・土星の位置を確認してから時期を答える"], "自分の過去で、29歳前後に起きた出来事を振り返りましょう（該当する方）。"],
      ["逆行とボイドタイム", ["水星逆行＝見直し・連絡ミスに注意。新しい契約より、やり直しに向く", "ボイドタイム＝月が次の星座に入る前の空白。重要な決定は避ける", "不安をあおらず「準備の時間」として伝える"], "次の水星逆行の期間を調べ、その期間にやるとよいことを3つ挙げましょう。"],
      ["時期を言い切る文章の型", ["「（月相）から（期間）のあいだに、（行動）すると流れに乗れます」", "根拠となる星の動きを一言添えると、説得力が増す", "確度が低いときは「目安」と明記する"], "型を使って、3つの相談への時期の回答文を作りましょう。"],
      ["第6章 確認テスト", ["太陽星座の運行", "月相のリズム", "時期の伝え方"], "架空の相談に、時期を含めた回答文を作成しましょう。"]
    ]},
    { t: "星位照合スプレッド", d: "独自の7天体スプレッドと共鳴判定", ls: [
      ["7天体スプレッドの並べ方", ["太陽＝本質、月＝感情、水星＝情報、金星＝愛とお金", "火星＝行動、木星＝好機、土星＝課題", "中央に太陽、その周りに6枚を曜日の順に置く"], "自分の今週について、7天体スプレッドを展開しましょう。"],
      ["1枚ずつ読む：天体の席とカード", ["「その天体の席に、このカードが座っている」と読む", "例：土星の席に星のカード＝課題は理想を言葉にすること", "席とカードの性質が似ていれば強調、違えばその差を読む"], "展開した7枚を、席の意味と合わせて一文ずつ読みましょう。"],
      ["共鳴スコアをつける", ["星座が一致＋3、支配星が一致＋2、今の太陽星座と一致＋2、エレメントが一致＋1", "合計4点以上＝高確度、2〜3点＝傾向、1点以下＝参考", "点数で伝え方の強さを決め、言いすぎ・言わなすぎを防ぐ"], "展開した7枚に共鳴スコアをつけ、合計点を出しましょう。"],
      ["7枚を1つの物語にまとめる", ["太陽のカードを主題にし、他の6枚をその展開として並べる", "高確度のカードを結論に、参考のカードは補足にする", "最後に「いつ・何をするか」を1つだけ示す"], "7枚の結果を300字の鑑定文にまとめましょう。"],
      ["1枚引き・3枚引きへの応用", ["1枚引きでも、カードの対応と相談者の星を照合すれば確度が出せる", "3枚引きは「いまの星回り・課題・開運の鍵」", "短い鑑定（SNS・電話）では3枚引き＋共鳴スコアが使いやすい"], "1日1回、1枚引きを星で照らし、記録をつけましょう。"],
      ["第7章 確認テスト", ["7天体の席の意味", "共鳴スコアの基準", "鑑定文のまとめ方"], "練習相手に7天体スプレッドで鑑定し、鑑定文を提出しましょう（添削プランの方）。"]
    ]},
    { t: "鑑定実践とプロの心得", d: "問いの設計から伝え方、倫理まで", ls: [
      ["問いを設計する", ["対象（誰が）・期間（いつまでに）・主体（私が何をするか）をはっきりさせる", "「うまくいく？」を「3か月以内に関係を進めるため、私が取るべき行動は？」へ", "問いが明確なほど、答えも明確になる"], "よくある曖昧な相談を5つ挙げ、それぞれを良い問いに作り直しましょう。"],
      ["伝え方：不安をあおらない", ["悪いカードも「注意点と対策」として伝える", "「必ず」「絶対」は使わない。共鳴スコアに応じて強さを変える", "相談者が自分で選べる余地を残す"], "ネガティブに見えるカード3枚を選び、前向きな伝え方を考えましょう。"],
      ["的中ログで読みを磨く", ["記録するもの：日付・問い・カード・共鳴スコア・予測・期日・結果", "期日が来たら結果を記入し、当たった型・外れた型を振り返る", "月に1度まとめると、自分の読みの癖が数字で見える"], "的中ログのシートを作り、今日から記録を始めましょう。"],
      ["鑑定の倫理と法律", ["医療・法律・投資の判断はしない。専門家への相談をすすめる", "高額な開運グッズの販売や、不安をあおる追加料金はトラブルのもと", "個人情報（生年月日・相談内容）は厳重に管理する"], "自分の鑑定ルールを5か条にまとめましょう。"],
      ["鑑定メニューと価格の決め方", ["時間（20分・40分）とスプレッド（3枚・7天体）で組み合わせる", "最初はモニター価格で実績と感想を集める（掲載許諾をとる）", "対面・電話・チャット・メールで、提供方法を選ぶ"], "自分の鑑定メニューを3つ作り、価格をつけてみましょう。"],
      ["修了テスト", ["第1〜8章の総まとめ", "模擬鑑定（7天体スプレッド＋時期の回答）", "鑑定文の提出"], "修了テストに合格すると修了認定証が発行されます（スタンダード以上）。"]
    ]}
  ];

  // ---- 第3章・第4章のカード資料（画像番号：ワンド22〜、カップ36〜、ソード50〜、ペンタクル64〜。エース,2〜10,ペイジ,ナイト,クイーン,キングの順） ----
  var SU = [["ワンド", 22, "火"], ["カップ", 36, "水"], ["ソード", 50, "風"], ["ペンタクル", 64, "地"]];
  function cimg(n) { return "/cards/" + ("0" + n).slice(-2) + ".webp"; }
  function fig(n, title, sub) {
    return '<figure><img src="' + cimg(n) + '" alt="' + esc(title) + '" width="400" height="600" loading="lazy"><b>' + esc(title) + "</b>" + esc(sub) + "</figure>";
  }
  // 星座, スート番号, 始まりの数, 3つのデカンの支配星（36デカン：火星から始まるカルデア順）
  var DECAN = [["牡羊座", 0, 2, "火星,太陽,金星"], ["牡牛座", 3, 5, "水星,月,土星"], ["双子座", 2, 8, "木星,火星,太陽"], ["蟹座", 1, 2, "金星,水星,月"],
    ["獅子座", 0, 5, "土星,木星,火星"], ["乙女座", 3, 8, "太陽,金星,水星"], ["天秤座", 2, 2, "月,土星,木星"], ["蠍座", 1, 5, "火星,太陽,金星"],
    ["射手座", 0, 8, "水星,月,土星"], ["山羊座", 3, 2, "木星,火星,太陽"], ["水瓶座", 2, 5, "金星,水星,月"], ["魚座", 1, 8, "土星,木星,火星"]];
  var COURT = [
    ["好奇心いっぱいで、よい知らせを運ぶ若者", "情熱のまま飛び出す冒険者", "明るく自信に満ち、人を引きつける人", "ビジョンを示して人を率いるリーダー"],
    ["素直で感受性の豊かな、夢見る人", "優しい誘いを持ってくるロマンチスト", "相手の心に寄り添う共感の人", "感情を受け止める包容力のある人"],
    ["観察力が鋭く、情報を集める人", "素早く決断して突き進む人", "冷静で自立した、的確に判断する人", "理性と公正さで裁く権威ある人"],
    ["地道に学び、一歩ずつ進む人", "時間をかけて着実に成果を出す人", "暮らしを豊かに整える実際的な人", "安定した富と実績を持つ人"]];
  var RK = ["ペイジ", "ナイト", "クイーン", "キング"];
  var EXTRA = {
    3: function () {
      var h = '<h2>資料：36デカンと数札</h2><p>星座ごとに、0〜10度・10〜20度・20〜30度の3つのデカンと、対応する数札を並べました。カードの絵と星の組み合わせを見比べながら、各レッスンを進めてください。</p>';
      h += DECAN.map(function (d) {
        var s = SU[d[1]], pl = d[3].split(",");
        return "<h3>" + d[0] + "（" + s[2] + "）</h3><div class=\"corr-grid\">" + [0, 1, 2].map(function (k) {
          var num = d[2] + k;
          return fig(s[1] + num - 1, s[0] + "の" + num, (k * 10) + "〜" + (k * 10 + 10) + "度・" + pl[k]);
        }).join("") + "</div>";
      }).join("");
      h += '<h3>エース：エレメントの根源</h3><div class="corr-grid">' + SU.map(function (s) { return fig(s[1], s[0] + "のエース", s[2] + "のエレメント"); }).join("") + "</div>";
      return h;
    },
    4: function () {
      var h = '<h2>資料：コートカード16枚</h2><p>スート（エレメント）と階級の組み合わせで、人物像の核ができています。下の一言は、レッスン4-3「人物像を描写する」の出発点です。</p>';
      return h + SU.map(function (s, si) {
        return "<h3>" + s[0] + "（" + s[2] + "）</h3><div class=\"corr-grid\">" + RK.map(function (r, ri) {
          return fig(s[1] + 10 + ri, s[0] + "の" + r, COURT[si][ri]);
        }).join("") + "</div>";
      }).join("");
    }
  };

  // Cloudflare は「/trial/01.html」を「/trial/01」で返すので、比較は .html を外して行う
  var bare = function (p) { return p.replace(/index(\.html)?$/, "").replace(/\.html$/, ""); };
  var path = bare(location.pathname);
  var isCourse = path.indexOf("/course/") === 0;
  // 本講座のサイト（course.euphoria-edu.jp）で体験と同じレッスン（第1章1-1〜1-3）を開いたときは、本講座の画面として扱う
  var onCourseSite = /^(course\.|astro-course\.)/.test(location.hostname);
  var params = new URLSearchParams(location.search);

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // ---- ヘッダーとフッター ----
  var header = el("header", { "class": "site-header" },
    '<div class="inner"><a class="brand" href="' + (isCourse || onCourseSite ? "/course/" : "/trial/") + '">星札クロスリーディング講座<small>' + (isCourse || onCourseSite ? "受講者専用ページ" : "体験コース") + '</small></a>' +
    '<nav class="site-nav">' + (isCourse || onCourseSite ? '<a href="/course/">目次</a>' : '<a href="/trial/">体験コース</a><a href="' + LP + '" target="_blank" rel="noopener">本講座のご案内</a>') +
    '<a href="/cdn-cgi/access/logout">ログアウト</a></nav></div>');
  document.body.insertBefore(header, document.body.firstChild);
  var footer = el("footer", { "class": "site-footer" }, '<div class="inner"><span>© 星札クロスリーディング講座｜株式会社ユーフォリア</span><span id="who"></span></div>');
  document.body.appendChild(footer);
  document.body.insertBefore(el("p", { "class": "copy-note" }, "教材の複製・録画・転載・共有は禁止されています。"), footer);

  fetch("/api/me").then(function (r) { return r.ok ? r.json() : null; }).then(function (me) {
    if (me && me.email) document.getElementById("who").textContent = "ログイン中：" + me.email;
    if (me && (me.plan === "standard" || me.plan === "pro")) {
      var st = document.getElementById("start-tensaku"); if (st) st.hidden = false;
      var hb = document.getElementById("hoko-box");
      if (hb) hb.hidden = false;
    }
    var hl = document.getElementById("hoko");
    if (hl) track("hoko");
    if (hl && me) renderHoko(hl, me.plan);
  }).catch(function () {});

  // ---- 進み具合の記録（本講座のみ）----
  function track(item) {
    if (!isCourse) return;
    try { fetch("/api/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ item: item }), keepalive: true }); } catch (e) { }
  }

  // ---- 動画 ----
  function mountVideos(root) {
    root.querySelectorAll(".video[data-l]").forEach(function (box) {
      box.innerHTML = '<div class="video-msg">動画を読み込んでいます…</div>';
      fetch("/api/video?l=" + encodeURIComponent(box.dataset.l)).then(function (r) { return r.json(); }).then(function (v) {
        if (v.status === "scheduled" && v.from) { var p = v.from.split("-"); box.innerHTML = '<div class="video-msg">' + (+p[1]) + "月" + (+p[2]) + "日に公開します。</div>"; return; }
        if (v.status !== "ok") { box.innerHTML = '<div class="video-msg">' + esc(box.dataset.wait || "このレッスンの動画は準備中です。公開までテキストで学習を進めてください。") + "</div>"; return; }
        box.innerHTML = "";
        var f = el("iframe", { src: v.src, allow: "accelerometer; gyroscope; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: "", title: "レッスン動画", loading: "lazy" });
        box.appendChild(f);
        var wm = el("div", { "class": "wm", "aria-hidden": "true" });
        wm.textContent = v.email || "";
        box.appendChild(wm);
      }).catch(function () {
        box.innerHTML = '<div class="video-msg">このレッスンの動画は準備中です。公開までテキストで学習を進めてください。</div>';
      });
    });
  }

  // ---- 補講動画（スタンダード：1〜6、プロ：1〜12）----
  var HOKO = [
    ["大アルカナ22枚と星の覚え方", "エレメント・惑星・星座の3グループでまとめて覚えるコツ", "第1章"],
    ["12星座をカードにつなぐ", "エレメントとクオリティから、星座と数札を結ぶ読み方", "第2章"],
    ["数札36枚を日付で読む", "デカンの日付を使って「いつごろ」を読む実例", "第3章"],
    ["コートカードの読み分け", "同じカードを人物・性格・時期のどれで読むかの判断", "第4章"],
    ["自分のパーソナルカードを出す", "太陽・月・ASCからカードを出す手順を実演", "第5章"],
    ["時期の出し方 実例編", "月相と天体の周期から「何月ごろ」と答えるまで", "第6章"],
    ["7天体スプレッド実例① 恋愛", "1件の鑑定を最初から最後まで解説", "第7章"],
    ["7天体スプレッド実例② 仕事", "恋愛との読みの違いも含めて解説", "第7章"],
    ["共鳴スコアと確度の迷いどころ", "判定が分かれやすいカードの並びを解説", "第7章"],
    ["鑑定文の直しどころ5つ", "問い・カードの重さ・行動・時期・言葉選びを、直す前と後の例で", "第8章"],
    ["鑑定文の伝え方 実例編", "同じ結果を、不安をあおらずに伝える書き方", "第8章"],
    ["的中ログで伸び続ける", "ログの振り返り方と、修了後の練習の続け方", "第8章"]
  ];
  function renderHoko(root, plan) {
    var item = function (h, i) {
      return '<section class="hoko-item"><h3>補講' + (i + 1) + "　" + esc(h[0]) + '</h3><p class="meta">' + esc(h[1]) + "（" + esc(h[2]) + "の補足）</p>" +
        '<div class="video" data-l="h' + (i + 1) + '" data-wait="この補講は準備中です。公開をお待ちください。"></div></section>';
    };
    var html = "<h2>スタンダード・プロフェッショナル（全6本）</h2>" + HOKO.slice(0, 6).map(item).join("");
    if (plan === "pro") html += "<h2>プロフェッショナル（後半6本）</h2>" + HOKO.slice(6).map(function (h, i) { return item(h, i + 6); }).join("");
    root.innerHTML = html;
    mountVideos(root);
  }

  // ---- 体験コースの各レッスン ----
  var main = document.querySelector("main.lesson");
  if (main && path.indexOf("/trial/") === 0) {
    var idx = TRIAL.findIndex(function (l) { return bare(l.href) === path; });
    var layout = el("div", { "class": "wrap lesson-layout" });
    var side = el("nav", { "class": "sidebar", "aria-label": "レッスン一覧" },
      (onCourseSite ? '<h2><a href="/course/chapter.html?c=1">第1章</a></h2><ol>' : "<h2>体験コース</h2><ol>") + TRIAL.map(function (l, i) {
        return '<li><a href="' + l.href + '"' + (i === idx ? ' aria-current="page"' : "") + '><span class="num">' + (i + 1) + "</span>" + esc(l.t) + "</a></li>";
      }).join("") + "</ol>");
    main.parentNode.insertBefore(layout, main);
    layout.appendChild(side);
    layout.appendChild(main);
    var foot = el("div", { "class": "lesson-foot" });
    var prev = TRIAL[idx - 1], next = TRIAL[idx + 1];
    if (onCourseSite) {
      if (idx >= 0) try { localStorage.setItem("hf_last", JSON.stringify({ href: TRIAL[idx].href, t: "レッスン1-" + (idx + 1) + " " + TRIAL[idx].t })); } catch (e) { }
      // 本講座では、1-3 のあとは章のページの 1-4 へ、1-1 の前は第1章のページへ戻る
      if (!prev) prev = { href: "/course/chapter.html?c=1", t: "第1章 " + CH[0].t };
      if (!next) next = { href: "/course/chapter.html?c=1#l4", t: CH[0].ls[3][0] };
      var cta = main.querySelector(".cta");
      if (cta) cta.remove();
    }
    foot.innerHTML = '<div class="pager">' +
      (prev ? '<a href="' + prev.href + '"><small>前のレッスン</small>' + esc(prev.t) + "</a>" : "<span></span>") +
      (next ? '<a class="next" href="' + next.href + '"><small>次のレッスン</small>' + esc(next.t) + "</a>" : "") + "</div>";
    main.appendChild(foot);
  }

  // ---- 本講座：目次 ----
  var toc = document.getElementById("toc");
  if (toc) {
    toc.innerHTML = CH.map(function (c, i) {
      return '<li><a href="/course/chapter.html?c=' + (i + 1) + '"><span class="n">' + (i + 1) + '章</span><span><span class="t">' + esc(c.t) + '</span><span class="d">' + esc(c.d) + "（全" + c.ls.length + "レッスン）</span></span></a></li>";
    }).join("");
    // ---- 学びの入口：「続きから学ぶ」と、困ったときの行き先 ----
    var last = null;
    try { last = JSON.parse(localStorage.getItem("hf_last") || "null"); } catch (e) { }
    var go = last && last.href ? last : { href: "/course/chapter.html?c=1", t: "第1章 " + CH[0].t };
    var start = el("div", { "class": "start-box", id: "start-box" },
      '<p class="start-title">迷ったら、ここから</p>' +
      '<ol class="start-steps">' +
      '<li><b>' + (last ? "続きから学ぶ" : "第1章からはじめる") + '</b><span>1レッスンは約2分の動画とテキスト、確認クイズです。</span>' +
      '<a class="btn-lesson" href="' + esc(go.href) + '">' + esc(go.t) + ' →</a></li>' +
      '<li><b>わからないときは、質問する</b><span>どのプランでも月3問まで。3営業日以内にお返事します。</span><a class="start-link" href="/course/shitsumon/">質問する →</a></li>' +
      '<li id="start-tensaku" hidden><b>自分の鑑定文を見てほしいときは、添削</b><span>直しどころと直した例を、3営業日以内にお返しします。</span><a class="start-link" href="/course/tensaku/">鑑定添削を提出する →</a></li>' +
      '</ol><p class="start-note">対応表・記入シートなどの教材は、このページのいちばん下にあります。</p>');
    var tocTitle = toc.previousElementSibling;
    toc.parentNode.insertBefore(start, tocTitle && tocTitle.classList.contains("section-title") ? tocTitle : toc);
  }

  // ---- 本講座：章ページ ----
  var chap = document.getElementById("chapter");
  if (chap) {
    var n = Math.min(Math.max(parseInt(params.get("c"), 10) || 1, 1), CH.length);
    var c = CH[n - 1];
    track("ch" + n);
    try { localStorage.setItem("hf_last", JSON.stringify({ href: "/course/chapter.html?c=" + n, t: "第" + n + "章 " + c.t })); } catch (e) { }
    document.title = "第" + n + "章 " + c.t + "｜星札クロスリーディング講座";
    var html = '<div class="lesson-head"><p class="crumb"><a href="/course/">目次</a> ＞ 第' + n + '章</p><h1>第' + n + "章 " + esc(c.t) + '</h1><p class="meta">' + esc(c.d) + "</p></div>";
    html += '<ol class="chap-index">' + c.ls.map(function (l, i) {
      return '<li><a href="' + (typeof l[1] === "string" ? l[1] : "#l" + (i + 1)) + '">' + esc(l[0]) + "</a></li>";
    }).join("") + "</ol>";
    if (EXTRA[n]) html += EXTRA[n]();
    c.ls.forEach(function (l, i) {
      if (typeof l[1] === "string") {
        // 体験講座と同じレッスン（別ページ）：順番がわかるように、ここに見出しと入口を置く
        html += '<section id="l' + (i + 1) + '"><h2>' + n + "-" + (i + 1) + " " + esc(l[0]) + '</h2><div class="box"><p>このレッスンは、体験講座と同じ内容のページで学びます。動画・テキスト・ワークがそろっています。</p><p><a class="btn-lesson" href="' + l[1] + '">レッスン' + n + "-" + (i + 1) + "を開く →</a></p></div></section>";
        return;
      }
      html += '<section id="l' + (i + 1) + '"><h2>' + n + "-" + (i + 1) + " " + esc(l[0]) + "</h2>" +
        (/テスト/.test(l[0]) ? "" : '<div class="video" data-l="c' + n + "-" + (i + 1) + '"></div>') +
        '<div class="box point"><p class="box-title">このレッスンの要点</p><ul>' + l[1].map(function (p) { return "<li>" + esc(p) + "</li>"; }).join("") + "</ul></div>" +
        '<div class="box work"><p class="box-title">ワーク</p><p>' + esc(l[2]) + "</p></div></section>";
    });
    var pv = n > 1 ? '<a href="/course/chapter.html?c=' + (n - 1) + '"><small>前の章</small>第' + (n - 1) + "章 " + esc(CH[n - 2].t) + "</a>" : "<span></span>";
    var nx = n < CH.length ? '<a class="next" href="/course/chapter.html?c=' + (n + 1) + '"><small>次の章</small>第' + (n + 1) + "章 " + esc(CH[n].t) + "</a>" : "";
    html += '<div class="lesson-foot"><div class="pager">' + pv + nx + "</div></div>";
    chap.innerHTML = html;

    var layout2 = el("div", { "class": "wrap lesson-layout" });
    var side2 = el("nav", { "class": "sidebar", "aria-label": "章の一覧" }, "<h2>目次</h2><ol>" + CH.map(function (x, i) {
      return '<li><a href="/course/chapter.html?c=' + (i + 1) + '"' + (i + 1 === n ? ' aria-current="page"' : "") + '><span class="num">' + (i + 1) + "</span>" + esc(x.t) + "</a></li>";
    }).join("") + "</ol>");
    chap.parentNode.insertBefore(layout2, chap);
    layout2.appendChild(side2);
    layout2.appendChild(chap);
    loadChapterText(n);
  }

  // ---- 本講座：本文（/course/text/cN.html の <section data-l="cN-M">）を各レッスンに差し込む ----
  function loadChapterText(n) {
    fetch("/course/text/c" + n + ".html", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) {
        if (!t) return;
        var doc = new DOMParser().parseFromString(t, "text/html");
        doc.querySelectorAll("section[data-l]").forEach(function (s) {
          var i = s.getAttribute("data-l").split("-")[1];
          var sec = document.getElementById("l" + i);
          if (!sec) return;
          var body = el("div", { "class": "lesson-body" }, s.innerHTML);
          var pt = sec.querySelector(".box.point");
          sec.insertBefore(body, pt);
          if (pt) pt.querySelector(".box-title").textContent = "このレッスンのまとめ";
        });
        mountTests(document.getElementById("chapter"));
        if (location.hash) { var target = document.getElementById(location.hash.slice(1)); if (target) target.scrollIntoView(); }
      })
      .catch(function () { });
  }

  // ---- 確認テスト：<div class="test"> の中の <fieldset class="q" data-a="正解の番号"> を採点する ----
  function mountTests(root) {
    root.querySelectorAll(".test").forEach(function (box) {
      if (box.dataset.ready) return;
      box.dataset.ready = "1";
      var qs = box.querySelectorAll(".q");
      var tid = Math.random().toString(36).slice(2, 7);
      qs.forEach(function (q, qi) {
        q.querySelectorAll("input").forEach(function (inp) { inp.type = "radio"; inp.name = "t" + tid + "_" + qi; });
        // 正解の位置が規則的にならないよう、選択肢の順番を毎回入れ替える
        var labels = Array.prototype.slice.call(q.querySelectorAll("label")), exp = q.querySelector(".exp");
        for (var i = labels.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = labels[i]; labels[i] = labels[j]; labels[j] = x; }
        labels.forEach(function (lb) { q.insertBefore(lb, exp); });
      });
      var bar = el("div", { "class": "test-bar" }, '<button type="button" class="test-btn">採点する</button><p class="test-score" aria-live="polite"></p>');
      box.appendChild(bar);
      var btn = bar.querySelector("button"), score = bar.querySelector(".test-score");
      btn.addEventListener("click", function () {
        if (box.classList.contains("graded")) {
          box.classList.remove("graded");
          qs.forEach(function (q) { q.classList.remove("ok", "ng"); q.querySelectorAll("input").forEach(function (i) { i.checked = false; }); });
          btn.textContent = "採点する"; score.textContent = "";
          box.scrollIntoView({ behavior: "smooth" });
          return;
        }
        var right = 0, blank = 0;
        qs.forEach(function (q) {
          var c = q.querySelector("input:checked");
          if (!c) blank++;
          var ok = c && c.value === q.dataset.a;
          if (ok) right++;
          q.classList.toggle("ok", !!ok);
          q.classList.toggle("ng", !ok);
        });
        if (blank && !confirm("まだ答えていない問題が " + blank + " 問あります。採点しますか？")) return;
        box.classList.add("graded");
        var pass = right >= Math.ceil(qs.length * 0.8);
        if (pass) track("test" + (parseInt(params.get("c"), 10) || 0));
        score.innerHTML = "<b>" + right + " / " + qs.length + " 問正解</b>　" + (pass ? (/[?&]c=8(&|$)/.test(location.search) ? "合格です。修了の手続きに進みましょう。" : "合格です。次の章へ進みましょう。") : "8割以上で合格です。解説を読んで、もう一度挑戦しましょう。");
        score.className = "test-score " + (pass ? "pass" : "retry");
        btn.textContent = "もう一度解く";
      });
    });
  }

  mountVideos(document);
})();
