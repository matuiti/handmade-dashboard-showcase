# 技術スタック

### 現時点でのまとめ

**フロントエンド／基盤**

- Next.js（App Router）
- TypeScript
- Tailwind CSS v4
- shadcn/ui

**認証**

- Auth.js（next-auth v5 beta、旧NextAuth.js）＋ Google Provider
- 実装済み（2026/08/05）。`auth.ts` / `src/proxy.ts` / `lib/data/users-repository.ts` / `lib/auth/require-admin.ts`。詳細は[権限設計](./01-login.md)・[decisions/08](./decisions/08-auth-js-v5-beta-and-manual-user-management.md)
- スプレッドシート接続用のサービスアカウントとは別に、Google Cloud ConsoleでOAuthクライアント（ウェブアプリケーション）を発行して使用

**データベース（現状）**

- Googleスプレッドシート（`googleapis`ライブラリ経由、Next.jsサーバーサイドからのみ読み書き）
- サービスアカウント方式（人間のログイン不要。GUI経由でのみ編集させる設計方針と合致）
- 用途はこのダッシュボード用のみ（ほかの用途のデータとはファイルを分ける）
- ※件数が増えてきたら、Supabaseなど別DBへの移行も検討（移行の目安件数は要検討）

**スマホ用ショートカットアイコン（2026/09/29決定・仮デザインで実装済み）**

- クライアント要望により、スマホのホーム画面に追加できるショートカットアイコンを用意する（ダッシュボード・在庫チェックアプリの両方）。Next.jsのファイル規約（`src/app/manifest.ts`・`icon.tsx`・`apple-icon.tsx`）で用意し、アイコン画像は`next/og`の`ImageResponse`で生成する（絵柄は`lib/app-icon.tsx`）。アイコンの正式なデザインはクライアント確認待ち（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/48](./decisions/48-home-screen-shortcut-icon.md)）

**開発フェーズの現在地（2026/09/29）**

- 実装済みの画面：TOP、商品（ジャンル別タイル表示）、店舗・売上、仕入れ先、タスク、イベント、アイデア、ユーザー管理、ログイン（Auth.js）
- 廃止済み：店舗の来店メモ（旧：補充メモ）、材料マスタ（Material）・商品⇔材料の紐付け（ItemRecipe）（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）
- 次：詳細は作業日誌（`docs/CONTEXT.md`。公開版には含めていない）の「今の悩み・次にやること」で管理していた

## 関連
- なぜスプレッドシートをDB代わりにしたか：[なぜDBの代わりにスプレッドシートを使うのか](./decisions/01-why-google-sheets.md)
- なぜ今はAPIを物理的に分離しないか：[なぜ今はDB・API・アプリを物理的に分離しないのか](./decisions/03-why-not-separate-api-yet.md)
- [目次に戻る](./README.md)
