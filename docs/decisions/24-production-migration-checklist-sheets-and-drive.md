# 24. 本番への切り替えで作家側に必要な作業を整理する

## 背景

[decisions/23](./23-thumbnail-image-google-drive-decision.md)でGoogle Driveのアップロード方式をサービスアカウントからOAuthに変更したことで、本番への切り替え時に「保存先のアカウントで一度だけ認可の同意をする」という作業が作家側に新しく発生した。これを機に、スプレッドシート分も含めて、テスト環境から本番環境に切り替えるときに必要になる作業を、着手前に整理しておいた。

[decisions/14](./14-production-admin-should-not-need-spreadsheet-access.md)の方針（「実際に困る場面が出てきたタイミングで個別に着手する」）どおり、これは今すぐ行う作業ではなく、切り替えが近づいたときに参照するためのもの。

## 作家側の作業（要旨）

- データ用のスプレッドシートを用意し、アプリのサービスアカウントに編集者として共有する。姉妹アプリ（在庫チェックアプリ）が読み取るための別のサービスアカウントには、閲覧者として共有する
- 画像の保存先として、普段使いとは別の専用アカウントを用意し、保存用のフォルダを作る（[decisions/25](./25-drive-oauth-security-followups.md)）
- 専用アカウントで、一度だけ認可の同意を行う
- ログインに使うGoogleアカウントを伝える（管理者として登録するため）

## 開発者側の作業（要旨）

- 本番環境の環境変数を、本番用の値（スプレッドシート・保存先フォルダ・認可の情報）に切り替える
- OAuthクライアントの「承認済みのリダイレクトURI」に、本番のコールバックURLを追加する
- 作家のアカウントを管理者として登録する
- （2026/10/01追加、[decisions/54](./54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）あとから足した列の見出しがあるかを確認し、店舗の「売上金額のまとめ先」を設定する

## ポイント

サービスアカウント方式のままであれば、作家側の作業はスプレッドシートの共有だけで済んだ。OAuth方式にしたことで「本人（専用アカウント）にしか押せない同意ボタン」が1つ増えた。具体的な手順は[セットアップ・デプロイ手順](../setup-and-deploy.md)にまとめている。

## 関連
- [decisions/03](./03-why-not-separate-api-yet.md)（スプレッドシートのサービスアカウント方式・テスト/本番分離の前提）
- [decisions/14](./14-production-admin-should-not-need-spreadsheet-access.md)（本番運用後、adminにスプレッドシートを直接触らせない方針）
- [decisions/23](./23-thumbnail-image-google-drive-decision.md)（Google Drive採用の経緯とOAuth方式への変更理由）
- [decisions/25](./25-drive-oauth-security-followups.md)（OAuth方式のセキュリティレビューと専用アカウント化の決定）
- [セットアップ・デプロイ手順](../setup-and-deploy.md)
- [目次に戻る](../README.md)
