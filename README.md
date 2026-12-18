# 作家活動ダッシュボード

個人事業主のハンドメイド作家さん向けに、提案から設計・実装・運用までを一人で担当した業務支援システムのうちの1つです。売上・店舗・商品・イベント・タスクを一か所にまとめ、作家さんとサポートメンバーが同じ画面を見ながら今後の方針を相談できるようにしています。

姉妹アプリの在庫チェックアプリ（店頭在庫をスマホで記録する）は別リポジトリです：[handmade-inventory-showcase](https://github.com/matuiti/handmade-inventory-showcase)

> このリポジトリは、実際に運用中のアプリのコードを、ポートフォリオ用に匿名化して公開したものです。店舗名などの固有名詞は架空の名前（店舗A・店舗Bなど）に置き換えています。開発時のコミット履歴（マージ済みのPR 115件、2026年11月末時点）は非公開のリポジトリにあり、ここには1つのコミットにまとめて載せています。公開しているのは2026年10月初めの時点のコードで、その後の変更（単体テストの追加、本番への切り替えなど）は含まれていません。

## デモ

デモ版：https://handmade-dashboard-showcase.vercel.app/

ログイン画面の「作家（管理者）として見る」「サポートメンバーとして見る」から、Googleアカウントなしで触れます。表示されるデータはすべて架空です。閲覧専用で、登録・編集のフォームは開けますが、保存しようとすると「保存されません」と表示されます。

デモ版は環境変数 `DEMO_MODE=true` で切り替えています。スプレッドシートへのアクセスを `lib/data/sheets-client.ts` に集めてあるので、デモではこのファイルの中だけで、読み込み先をメモリ上の架空データ（[lib/data/demo/](lib/data/demo/)）に差し替えています。画面やAPIのコードはデモ用に変えていません。

はじめは書き込みもメモリ上に残して試せるようにしましたが、Vercelではリクエストが複数のサーバーに振り分けられるため、登録した内容が次の画面で消えることがありました。見る人に不具合と受け取られないよう、閲覧専用にしています。

## 主な機能

- **TOP**：月ごとの売上推移、店舗別の比較、次のイベントまでのカウントダウン、タスクの状況
- **店舗・売上**：委託先ごとの手数料・締め日・振込サイクルを管理。売上は「店舗×月」の単位で入力し、手数料と諸経費を引いた手取り額で表示
- **商品**：ジャンル別のタイル表示。サムネイル画像はGoogleドライブに保存
- **仕入れ先・イベント・タスク・アイデア**：イベントはカレンダー表示、写真、売上の記録つき
- **ユーザー管理と権限**：Googleログイン。作家本人（管理者）とサポートメンバーで、できる操作を分けている
- スマホのホーム画面に追加できるアイコン

## 構成

```mermaid
flowchart LR
  subgraph Vercel
    D[ダッシュボード<br>Next.js]
    I[在庫チェックアプリ<br>Next.js]
  end
  S1[(ダッシュボード用<br>スプレッドシート)]
  S2[(在庫チェック用<br>スプレッドシート)]
  G[Googleドライブ<br>画像]
  A[Googleログイン<br>Auth.js]

  D -- 読み書き --> S1
  I -- 店舗・商品を読み取り専用で参照 --> S1
  I -- 読み書き --> S2
  D --> G
  I --> G
  D --- A
  I --- A
```

- 図は公開しているコード（2026年10月初めの時点）の構成です。本番は2026年11月にNetlifyへ移しました（デモ版はVercelのままです）
- データはGoogleスプレッドシートに置いています（サービスアカウント経由、サーバー側からのみ読み書き）。理由は [decisions/01](docs/decisions/01-why-google-sheets.md) にまとめています
- スプレッドシートへのアクセスは `lib/data/` に集めています。画面からは直接触らせず、将来DBに移すときもこの層を差し替えるだけで済む形です（[decisions/03](docs/decisions/03-why-not-separate-api-yet.md)）

## 技術スタック

Next.js（App Router） / TypeScript / Tailwind CSS v4 / shadcn/ui / Recharts / Auth.js v5（Google Provider） / Google Sheets API / Google Drive API / Vercel（本番は2026年11月にNetlifyへ移行）

## ドキュメント

| 場所 | 中身 |
|---|---|
| [docs/README.md](docs/README.md) | ドキュメント全体の目次 |
| [docs/decisions/](docs/decisions/) | 設計判断の記録（ADR、54件）。方針を変えたときも過去の記録は消さず、何をなぜ覆したかを残しています |
| [docs/02-screens/](docs/02-screens/) | 画面ごとの仕様 |
| [docs/04-data-model.md](docs/04-data-model.md) | データの型とスプレッドシートの列構成 |
| [CLAUDE.md](CLAUDE.md) | AIコーディングエージェント（Claude Code）向けの作業ルール |

まず読むなら、次の判断がこのプロジェクトらしいところです。

- [decisions/11](docs/decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)：現場の実態を見て、原価・利益の自動計算をやめた
- [decisions/14](docs/decisions/14-production-admin-should-not-need-spreadsheet-access.md)：「作家本人にスプレッドシートを触らせない」を前提にした
- [decisions/25](docs/decisions/25-drive-oauth-security-followups.md)・[26](docs/decisions/26-drive-oauth-security-followups-implemented.md)：画像保存まわりの権限の範囲を見直した
- [decisions/53](docs/decisions/53-event-sales-and-drop-shop-share-mode.md)：イベントの売上をどこに持たせるか、3案を比べて決めた

## AIとの協働について

実装はAIコーディングエージェント（Claude Code）と協働して進めました。設計判断と品質の確認は自分が持ち、次の仕組みで支えています。

- `CLAUDE.md` と作業日誌（`docs/CONTEXT.md`）で、プロジェクトの前提・ルール・現在地をAIと共有する（作業日誌は公開版には含めていません）
- 変更はすべてfeatureブランチとプルリクエストを経由させる
- 大きな変更は「1ステップ＝1セッション＝1PR」に分け、1回の作業で1つの手順だけを進める
- 画面の変更は、Playwrightでブラウザを操作して実際の表示を確認する。そのために開発環境限定のログインバイパスを用意した（[decisions/17](docs/decisions/17-dev-only-login-bypass-for-automated-verification.md)）

## ローカルで動かす

```bash
npm install
cp .env.local.example .env.local   # 値を埋める
npm run dev
```

必要な環境変数とGoogle Cloud側の準備は [docs/setup-and-deploy.md](docs/setup-and-deploy.md) を参照してください。スプレッドシートのシート名・列構成は [docs/04-data-model.md](docs/04-data-model.md) にあります。

Googleの準備なしで動かすだけなら、デモ版として起動できます（`.env.local` に設定するのは次の2つだけ）。

```bash
DEMO_MODE=true
AUTH_SECRET=（npx auth secret などで生成したランダムな文字列）
```
