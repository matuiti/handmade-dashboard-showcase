# 権限設計（認証・認可）

Googleログイン（Auth.js）を利用し、スプレッドシート内のユーザーマスタと照合してアクセスを制御する。

| 役割（ロール） | 対象者 | TOP閲覧 | 詳細閲覧 | コメント投稿 | 売上・マスター編集 |
|---|---|---|---|---|---|
| 管理者 (admin) | アプリ発起人/責任者（1名） | ◯ | ◯ | ◯ | ◯（GUIからのみ） |
| メンバー (member) | 共同制作者など | ◯ | ◯ | ◯ | ×（ボタン非表示・APIブロック） |
| 未登録・部外者 | 上記以外 | × | × | × | ×（ログイン画面へ強制遷移） |

> 上記表にない粒度（例：TASKS画面の進捗ステータス変更）は、各画面ページ側の記述を優先する。TASKS画面ではメンバーによる進捗変更・コメントを許可している。

### 流れの確認

1. フロントエンド → サーバーへログイン要求
2. サーバー側でGoogleアカウントを確認し、ログインを許可（＝「あなたは誰か」を確定する）
3. フロント側は、ログインした人の役割（admin/member）に応じてボタンなどの表示・非表示を切り替える
4. 管理者専用の処理が要求されたら、サーバー側でも改めて「本当に管理者か」を再チェックしてから実行する

### 補足：3と4の「役割の違い」

- **3（フロント側の表示制御）は「親切のため」であって、「安全のため」ではない**
- **4（サーバー側の再チェック）が「本当の安全対策」**

つまり、3は「なくても安全性には影響しないが、使い勝手のために必要」、4は「これがないと権限設計そのものが意味をなさない、絶対に必要なもの」という重み付けの違いがあります。実装するとき、もし時間が足りずどちらかを削るとしたら、絶対に4を残す（3は後回しにできる）という優先順位で考えると安全です。

## 実装状況（2026/08/07）

- 1〜4はすべて実装済み
  - `auth.ts`（Auth.js v5 / next-auth v5 beta。採用理由は[decisions/08](./decisions/08-auth-js-v5-beta-and-manual-user-management.md)）：Googleログイン後、`lib/data/users-repository.ts`の`Users`シートと照合し、未登録メールは`signIn`コールバックで拒否
  - `src/proxy.ts`：未ログインならログイン画面（`/login`）へリダイレクト（未登録・部外者を締め出す）
  - `lib/auth/require-admin.ts`：Shops/Sales/Suppliers/Items等の全POST/PUT/DELETEルートで、admin以外を403で拒否
  - 3（フロント側の表示制御：memberに対して編集・登録ボタンを非表示にするUI制御）：`lib/auth/role-context.tsx`の`useRole()`（`isAdmin`）で、Shops/Sales/Suppliers/Itemsの登録・編集ボタンとフォームを制御。経緯は[decisions/09](./decisions/09-member-ui-control-and-role-preview-toggle.md)
  - Usersシート（誰がログインできるか）の登録・更新・削除も`/users`画面（管理者限定）から行えるようになり、管理者がスプレッドシートを直接編集する必要がなくなった。あわせて各マスタ（Shop/Supplier/Material/Item/Sale）に削除機能を追加した。経緯・詳細は[decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)

## レビュー用の表示ロールプレビュー（開発限定機能）

開発・レビュー期間中、他のメンバーやクライアントにレビューしてもらう際の便宜として、Header右上に「表示プレビュー（管理者／メンバー）」トグルを用意している。

- ログイン中の本人が、管理者視点／メンバー視点の見た目をその場で切り替えて確認できる（誰でも事前登録済みのGoogleアカウントでログインする必要がある点は従来通り変わらない）
- 切り替わるのは**見た目（3の表示制御）だけ**で、実際のAPI権限（4のサーバー側再チェック）には一切影響しない
- 環境変数`ENABLE_ROLE_PREVIEW`が`true`のときのみ有効。本番環境では未設定にして無効化する想定
- 詳細・設計判断の経緯は[decisions/09](./decisions/09-member-ui-control-and-role-preview-toggle.md)を参照

## 開発用ログインバイパス（開発限定機能。上記プレビューとは別物）

AIエージェントや自動テストがGoogleログインという自動化できない壁を越えられないため、開発環境限定でGoogleを経由せずログインできるバイパスを用意している。

- `/login`画面に「開発用：ログインをスキップ（管理者）」ボタンが表示され、押すと架空のメールアドレス（`dev-bypass@local.test`）で正式なセッションが発行される（常にadmin権限）
- 上記の表示ロールプレビューと異なり、**ログインそのものを経由しない**点が違う。またレビュー用途ではなく、AIによる画面確認・自動テスト専用
- `NODE_ENV !== 'production'` かつ 環境変数`ENABLE_DEV_LOGIN_BYPASS`が`true`のときのみ有効（二重ガード。本番では絶対に有効化されない）
- 詳細・設計判断の経緯は[decisions/17](./decisions/17-dev-only-login-bypass-for-automated-verification.md)を参照

## 関連
- ロールの型定義は[データの型：User](./04-data-model.md#user)を参照
- 画面ごとの権限の詳細は各画面ページを参照：[TOP](./02-screens/top.md) / [ITEMS](./02-screens/items.md) / [SHOPS & SALES](./02-screens/shops-sales.md) / [仕入れ先](./02-screens/suppliers.md) / [TASKS](./02-screens/tasks.md)
- [目次に戻る](./README.md)
