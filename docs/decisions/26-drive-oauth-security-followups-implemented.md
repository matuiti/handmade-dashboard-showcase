# 26. Drive OAuthセキュリティ対応3点のうち、コードで完結する2点を実装

## 背景

[decisions/25](./25-drive-oauth-security-followups.md)で合意した3つの対応方針のうち、実装を進めた。

## 対応2：一度きりの認可用エンドポイントを塞ぐ

decisions/25では「コードから削除する、もしくは追加のガードを設ける」の両案を残していたが、[decisions/24](./24-production-migration-checklist-sheets-and-drive.md)にあるとおり本番でも専用アカウントで同じ同意フローを再度踏む必要があるため、**削除せず環境変数ガードを追加する**方式を採用した。既存の`ENABLE_DEV_LOGIN_BYPASS`（[decisions/17](./17-dev-only-login-bypass-for-automated-verification.md)）・`ENABLE_ROLE_PREVIEW`（[decisions/09](./09-member-ui-control-and-role-preview-toggle.md)）と同じ「デフォルトOFF、必要なときだけ一時的にON」というパターンに合わせた。

- `lib/auth/require-drive-auth-setup-enabled.ts`を新設。`ENABLE_DRIVE_AUTH_SETUP=true`が設定されていなければ404を返す
- `src/app/api/drive-auth/start`・`/callback`の両方に、既存の`requireAdmin`チェックより先にこのガードを追加（環境変数が立っていなければadminでも到達できない、フェイルクローズの構成）
- 再度実行が必要になったとき（専用アカウントへの切り替え、本番での同意）は、`.env.local`（または対象環境の環境変数）に`ENABLE_DRIVE_AUTH_SETUP=true`を一時的に設定し、作業後は必ず外す運用とする

## 対応3：サムネイル差し替え・削除時に古いDriveファイルも削除

- `lib/data/drive-client.ts`に`deleteThumbnail(url)`を追加。URLから`fileId`を抽出し`drive.files.delete`を呼ぶ。既に手動削除済み等の理由で失敗しても商品の更新・削除自体は失敗させたくないため、内部でエラーを握りつぶし警告ログのみ出すベストエフォート処理とした
- `lib/data/items-repository.ts`の`updateItem`：更新前の`thumbnailUrl`をスプレッドシートから読み取り、新しい値と異なる場合（差し替え・削除いずれも）に古いファイルを削除
- 同ファイルの`deleteItem`：商品削除時、`thumbnailUrl`が設定されていればあわせてDriveのファイルも削除

## 未実装（対応1）

**専用Googleアカウントの新規作成**は、ブラウザでの手作業（アカウント作成・Drive上でのフォルダ作成・OAuth同意）が必須なためAIでは代行できず、ユーザー自身の作業として案内した。手順は[setup-and-deploy.md](../setup-and-deploy.md)にまとめた。

## 動作確認

- `tsc --noEmit`・`eslint`とも通過確認済み（2026/08/08）
- 対応1（専用アカウント化）も完了し、`GOOGLE_DRIVE_FOLDER_ID`・`GOOGLE_DRIVE_REFRESH_TOKEN`を専用アカウント側の値に切り替えたうえで、実機相当の確認まで完了した（2026/08/09、AIがAPI経由で実施）：
  - 専用アカウントのDriveフォルダへのアップロード（`POST /api/items/thumbnail`）が成功することを確認
  - テスト用商品を作成しサムネイルを差し替え（`PUT /api/items/[id]`）→ 旧ファイルがDrive上で404（削除済み）になり、フォルダ内には新ファイルのみが残ることを確認
  - テスト用商品を削除（`DELETE /api/items/[id]`）→ 紐づいていたサムネイルもDrive上から削除され、フォルダが空になることを確認
  - `ENABLE_DRIVE_AUTH_SETUP=true`の状態で`/api/drive-auth/start`がGoogle同意画面へ正しくリダイレクトされることを確認
  - `.env.local`から`ENABLE_DRIVE_AUTH_SETUP`を外した状態で、`/api/drive-auth/start`・`/callback`とも管理者セッションであっても404を返すことを確認（フェイルクローズが機能）
  - 確認に使ったテスト商品・アップロード画像・検証用スクリプトはすべて後片付け済み

## 対応1（専用アカウント化）の実施メモ

専用アカウントには、日常的に使っていないアカウントを用意して切り替えた。decisions/25の狙い（普段使いのアカウントを使わず、漏洩時の被害範囲を隔離する）は、これで満たせる。

切り替えで分かった制約：切り替え前のアカウントに保存したファイルは、新しいアカウントへ自動では移らず、新しいアカウントの認可では削除もできない（`deleteThumbnail`は失敗しても警告ログを出すだけなので、商品データの更新自体は成功する）。切り替えをまたぐテスト用の画像は、手作業で整理し直した。

## 関連
- [decisions/25](./25-drive-oauth-security-followups.md)（3点の対応方針の合意）
- [decisions/23](./23-thumbnail-image-google-drive-decision.md)（Google Drive採用の経緯）
- [decisions/24](./24-production-migration-checklist-sheets-and-drive.md)（本番移行チェックリスト）
- [目次に戻る](../README.md)
