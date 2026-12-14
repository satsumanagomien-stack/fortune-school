# ユーフォリア占術スクール

占いサイト「命式と九星」（https://fortune-app.satsuma-nagomien.workers.dev/）の鑑定内容に沿って、
四柱推命・数秘術・九星氣学・タロットを **初級・中級・上級** のテキストで学べる静的サイトです。

## 構成

```
public/
  index.html            トップ（コース一覧・進捗）
  beginner/             初級 6講（index.html + 01〜06.html）
  intermediate/         中級 6講
  advanced/             上級 6講
  assets/style.css      共通スタイル（ライト/ダーク対応）
  assets/app.js         ヘッダー・講座ナビ・前後リンク・読了ボタン（進捗はブラウザの localStorage）
  cards/00〜77.webp     カード画像（占いサイトと同じ番号）
  404.html
tools/serve.ps1         ローカル確認用サーバー
wrangler.jsonc          Cloudflare Workers（静的アセット）設定
```

カード番号：00〜21 大アルカナ／22〜35 ワンド／36〜49 カップ／50〜63 ソード／64〜77 ペンタクル（各スートはエース〜10、ペイジ、ナイト、クイーン、キングの順）。

## 星札クロスリーディング講座（受講者専用・ログイン制）

`members/` は有料講座の受講ページです。上の公開サイトとは別の Worker として動き、Cloudflare Access のログインを通った人だけが見られます。

- `astro-trial`（体験コースのみ）と `astro-course`（本講座すべて）の2つを、同じフォルダから `wrangler.trial.jsonc` / `wrangler.course.jsonc` でデプロイします
- 動画は Cloudflare Stream の署名付きURLで配信（ダウンロード不可）。動画IDは `members/public/assets/videos.json` に入れます
- 設定と受講者登録のやり方は `members/設定と受講者登録の手順.md` を見てください
- ローカル確認：`powershell -ExecutionPolicy Bypass -File tools\serve.ps1 -Port 8789 -Dir ..\members\public` → http://localhost:8789/trial/01

## 講座の追加・編集

1. `public/<レベル>/0N.html` を編集（既存ファイルをコピーすると楽です）。`<main class="lesson" data-lesson="b1">` の ID で講座を識別します。
2. 講座を増やすときは `public/assets/app.js` の `COURSE` にタイトルと説明を追加します（サイドバー・一覧・前後リンクに自動反映）。

## ローカルで確認

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

→ http://localhost:8788/

## Cloudflare へのデプロイ

ビルドは不要です。Cloudflare ダッシュボードで：

1. **Workers & Pages → 作成 → Import a repository** でこの GitHub リポジトリを選択
2. ビルドコマンド：空欄／デプロイコマンド：`npx wrangler deploy`（既定のまま）
3. 保存すると `fortune-school.<アカウント>.workers.dev` で公開され、以後 `main` へのプッシュで自動デプロイされます

Node.js がある環境なら `npx wrangler deploy` で手元からも公開できます。
