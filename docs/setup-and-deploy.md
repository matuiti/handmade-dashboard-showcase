# セットアップ・デプロイ手順

## 本番環境（Vercel）
- 公開URL：https://<本番ドメイン>
- 接続先のスプレッドシートは環境変数で切り替える（初回デプロイの時点では、開発と同じテスト用スプレッドシートに接続していた）
- レビュー用ロールプレビュートグル（`ENABLE_ROLE_PREVIEW`）は、レビュー期間中だけ有効にする。実際の運用開始時はfalse/未設定に戻すこと
- 開発用ログインバイパス（`ENABLE_DEV_LOGIN_BYPASS`、[decisions/17](./decisions/17-dev-only-login-bypass-for-automated-verification.md)）は、`NODE_ENV`が本番では自動的に`production`になるため設定しても無効化される想定だが、念のためVercelには**登録しないこと**

### デプロイ時の注意点（2026/08/06、初回デプロイでハマった点）

初回デプロイ時、Vercel側に環境変数を1つも登録していなかったため、ログインボタンを押しても本番だけログインできない不具合が発生した。原因切り分けと対処は以下の通り：

1. **Vercelに環境変数が1つも登録されていなかった**：`.env.local`にある変数（`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `AUTH_SECRET` / `GOOGLE_SHEETS_CLIENT_EMAIL` / `GOOGLE_SHEETS_PRIVATE_KEY` / `GOOGLE_SHEETS_SPREADSHEET_ID` / `ENABLE_ROLE_PREVIEW`）を、Vercelの Project Settings → Environment Variables に全て登録する必要がある（Environmentは今回Productionのみ。Previewは未対応、必要になったタイミングで都度対応する方針）
2. **`AUTH_SECRET`未設定だと`MissingSecret`エラーで即失敗する**：Auth.js v5は本番でこれが必須
3. **Google Cloud Consoleの「承認済みのリダイレクトURI」は、ログイン画面のURL（`/login`）ではなく、OAuthコールバック専用エンドポイント`https://<ドメイン>/api/auth/callback/google`を登録する**（`/login?callbackUrl=...`のようなURLを登録すると`redirect_uri_mismatch`エラーになる）
4. **Vercelの環境変数の値には、`.env.local`のダブルクォートを含めない**：`.env.local`はファイル記法上ダブルクォートで囲むが（例：`GOOGLE_SHEETS_CLIENT_EMAIL="foo@x.iam.gserviceaccount.com"`）、Vercelの入力欄は値をそのまま1つの文字列として扱うため、クォートごと貼り付けると値自体が不正になる。特に`GOOGLE_SHEETS_PRIVATE_KEY`・`GOOGLE_SHEETS_CLIENT_EMAIL`で発生し、Sheets接続が静かに失敗して「Usersシートに登録されていないアカウント」と同じ`AccessDenied`エラーになるため気づきにくい（`lib/data/sheets-client.ts`のgetRangeは「シート未作成」エラーのみ空配列にフォールバックする設計だが、認証エラーの経路でも実質同じ見え方になった）
5. Vercelは環境変数を「Sensitive」として保存すると、保存後は二度と値を画面上で確認できない（上書きのみ可能）。値が正しいか怪しい時は、確認しようとせず`.env.local`から貼り替えて上書きするのが早い

## Drive専用アカウントのセットアップ手順

[decisions/25](./decisions/25-drive-oauth-security-followups.md)・[decisions/26](./decisions/26-drive-oauth-security-followups-implemented.md)を受けて、画像の保存先を、普段使いとは別の専用のGoogleアカウントに切り替える手順。本番でも同じ手順で行う。

1. **専用Googleアカウントを用意する**（普段使いアカウントとは別。用途が分かる名前にする。例：`<アプリ名>-drive@gmail.com`）。既存のログインセッションと混同しないよう、シークレットウィンドウで作業するのがおすすめ
   - 専用アカウント化の目的は「日常的に使っていないアカウントであること」なので、新規作成でなくてもよい（新規作成は、電話番号ごとの作成数の上限で進めないことがある）
2. その専用アカウントで、サムネイル画像保存用の新しいDriveフォルダを作成し、フォルダを開いてURLの`/folders/`以降の文字列（フォルダID）を控える
3. `.env.local`の`GOOGLE_DRIVE_FOLDER_ID`を、上記の新しいフォルダIDに書き換える
4. `.env.local`に`ENABLE_DRIVE_AUTH_SETUP=true`を一時的に追加し、devサーバーを再起動する（このフラグがないと`/api/drive-auth/start`・`/callback`は404になる。decisions/26参照）
5. 専用アカウントで**ログインした状態のブラウザ**（かつ、このアプリに管理者としてログイン済みの状態）で、`http://localhost:3000/api/drive-auth/start`を開き、Googleの同意画面で許可する
   - 「このアプリは確認されていません」という警告が出るが、自分たちのアプリなので想定内（`decisions/23`のときと同様）
   - **注意**：もしGoogleから同意そのものをブロックされる場合（OAuth同意画面が非公開の審査状態などが原因の可能性）、Google Cloud Consoleの「OAuth同意画面」→「テストユーザー」に専用アカウントのメールアドレスを一時的に追加してから再度試す
6. `/callback`に表示されたrefresh tokenを、`.env.local`の`GOOGLE_DRIVE_REFRESH_TOKEN`に貼り付け、devサーバーを再起動する
7. `/items`ページでサムネイルの新規アップロード・差し替え・削除を試し、専用アカウントのDriveフォルダにファイルが作成・削除されることを確認する
8. 確認できたら`.env.local`から`ENABLE_DRIVE_AUTH_SETUP=true`を削除し、エンドポイントを再び塞ぐ
9. （任意・推奨）以前に認可していたアカウントの[Googleアカウントのセキュリティ設定](https://myaccount.google.com/permissions)から、このアプリ（OAuthクライアント）へのアクセス権を取り消す。これにより、それまで発行されていたrefresh tokenが失効する

本番移行時は、上記と同じ手順を**作家本人が用意した専用アカウント**で行う（[decisions/24](./decisions/24-production-migration-checklist-sheets-and-drive.md)参照。対象の`.env.local`の代わりにVercelの環境変数を更新する）。

## 関連
- [目次に戻る](./README.md)
