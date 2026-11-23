# 23. 商品サムネイル画像の保存方式をGoogle Driveに正式決定

## 背景

[decisions/19](./19-artist-meeting-2026-08-08-field-adjustments.md)で検討した3案（画像URL貼り付け／Vercel Blob／Google Drive）のうち、Google Drive案が有力だったものの、正式決定には至らず保留としていた。今回のセッションで、Google Driveを正式採用として進めることをユーザー（開発者）と確認した。

## 決定

商品サムネイル画像の保存先は **Google Drive** とする。

理由（[decisions/19](./19-artist-meeting-2026-08-08-field-adjustments.md)の再掲・確定）：
- Sheets接続に使っている既存のサービスアカウント（`<サービスアカウントのメールアドレス>`）をそのまま流用でき、新規の外部サービス契約が不要
- 保存先はGoogleアカウントの無料ストレージ（通常15GB）で、商品数が増えても当面費用がかからない
- 画像URL貼り付け案のような、利用者が別の場所に画像を置いてURLを用意する手間がない

## テスト段階の運用方針

スプレッドシートと同じ方針を踏襲する：**開発中は開発用のGoogleアカウント上にテスト用フォルダを作り、本番のDriveとは分離する**。

- テスト用のDriveフォルダを1つ作成した（フォルダID: `.env.local`の`GOOGLE_DRIVE_FOLDER_ID`）
- フォルダIDは環境変数`GOOGLE_DRIVE_FOLDER_ID`として`.env.local`に追加する（`GOOGLE_SHEETS_SPREADSHEET_ID`と同じパターン）

### 認証方式の当初案が実装時に破綻した経緯（重要）

当初は「Sheets接続と同じサービスアカウントを編集者として共有フォルダに追加し、JWTで認証する」方式を想定していた（Sheetsと全く同じパターンで理解しやすいため）。実際にフォルダを共有して`drive.files.create`を呼んだところ、以下のエラーで失敗した：

> Service Accounts do not have storage quota. Leverage shared drives, or use OAuth delegation instead.

サービスアカウントには保存容量（クォータ）そのものが存在せず、新規ファイルの作成は「共有ドライブ（Shared Drive）」か「ドメイン全体委任（domain-wide delegation）」のどちらかが必須という、Google Drive特有の制約による。スプレッドシートは既存ファイルの中身を書き換えるだけなのでこの制約にかからないが、Driveは新規ファイルを作る操作のため影響を受ける。共有ドライブ・ドメイン全体委任はいずれもGoogle Workspace（有料の法人向けプラン）限定の機能で、個人の無料Googleアカウントでは使えない。

対応として、認証方式を**OAuth（認可したGoogleアカウントのDrive容量を使う）**に変更した：

- ログイン機能で使っている既存のOAuthクライアント（`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`）を流用し、保存先のアカウントで一度だけ`https://www.googleapis.com/auth/drive`スコープで追加の同意を行う（`src/app/api/drive-auth/start` → Google同意画面 → `src/app/api/drive-auth/callback`でrefresh tokenを取得）
- 取得したrefresh tokenを`.env.local`の`GOOGLE_DRIVE_REFRESH_TOKEN`に保存し、`lib/data/drive-client.ts`はこれを使ってOAuth2クライアントを構築する（サービスアカウントのJWTではなくOAuth2Client + refresh token）
- Google Cloud Console側で、このOAuthクライアントの「承認済みのリダイレクトURI」に`http://localhost:3000/api/drive-auth/callback`の追加が必要
- アップロードしたファイルは、アプリの`<img>`タグから直接表示できるよう`permissions.create`で「リンクを知っている全員が閲覧可」に変更する。表示URLは`https://lh3.googleusercontent.com/d/{fileId}`形式
- 本番では、保存先のアカウントで同じ一度きりのOAuth同意を行う（どのアカウントを使うかは[decisions/25](./25-drive-oauth-security-followups.md)で見直した）

## 動作確認用テスト画像

実装・動作確認用に、プレースホルダー画像5枚を生成し`public/test-thumbnails/`に配置した（PowerShellの`System.Drawing`で生成。外部の画像素材は使用していない）。既存のダミー商品8件のうち5件に対応する色分けした円形プレースホルダー：

- `sticker_s.png`（ステッカー（小）想定）
- `can_badge.png`（缶バッジ想定）
- `acrylic_stand.png`（アクリルスタンド想定）
- `acrylic_keyholder.png`（アクリルキーホルダー想定）
- `clear_file.png`（クリアファイル想定）

## 実装状況（完了、2026/08/08）

- `lib/data/drive-client.ts`新設（OAuth2Client + refresh tokenでの認証、アップロード、公開権限付与）
- `POST /api/items/thumbnail`（アップロード専用エンドポイント。admin限定）を新設
- `Item`型に`thumbnailUrl`を追加。`lib/data/items-repository.ts`のスプレッドシート列をA:D→A:Eに拡張（E列がthumbnailUrl）。スプレッドシート「Items」シートのE1に`thumbnailUrl`ヘッダーを追加済み
- `src/app/items/page.tsx`：登録・編集フォームにファイル選択UI（`ThumbnailField`）、一覧表にサムネイル列を追加
- 一度きりのOAuth認可ルート`src/app/api/drive-auth/start`・`/callback`を新設（admin限定）
- `public/test-thumbnails/`の5枚のテスト画像で、アップロード→ダミー商品5件への紐付け（更新）→スプレッドシートへの反映まで、実際にAPI経由で動作確認済み（`https://lh3.googleusercontent.com/d/{fileId}`が画像として正しく表示されることも確認済み）
- `tsc --noEmit`・`eslint`とも通過確認済み
- **修正（同日、実機フィードバック）**：当初`ThumbnailField`はファイル選択と同時にDriveへアップロードする作りだったため、登録・編集フォームをキャンセルしても画像だけがDrive上に残ってしまう問題があった。ファイル選択時点では`URL.createObjectURL`によるブラウザ内プレビューのみに留め、実際のアップロードはフォーム保存（「登録する」「更新する」を押した時点）まで遅延させるよう修正した

## 関連
- [decisions/19](./19-artist-meeting-2026-08-08-field-adjustments.md)（保留の経緯・検討した3案）
- [ITEMS](../02-screens/items.md)
- [データの型について](../04-data-model.md)
