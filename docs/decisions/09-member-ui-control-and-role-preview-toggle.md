# 09. member向けUI制御の実装と、レビュー用ロールプレビュートグルの追加

## 決めたこと

1. [decisions/08](./08-auth-js-v5-beta-and-manual-user-management.md)で見送っていたフロント側UI制御（memberに対して編集・登録ボタンを非表示にする）を実装した。対象はShops/Sales/Materials/Itemsの4画面（登録ボタン・編集ボタン・登録/編集フォーム・店舗の補充メモ記録フォーム）
2. あわせて、開発・レビュー期間限定の「表示ロールプレビュートグル」をHeaderに追加した。ログイン中の本人（admin/member問わず）が、管理者視点／メンバー視点それぞれの見た目をその場で切り替えて確認できる
3. プレビューは**見た目（編集ボタン・フォームの表示/非表示）のみを切り替える**。実際のAPI権限には一切影響させない（`lib/auth/require-admin.ts`によるサーバー側再チェックは従来通り本当のセッションロールで判定する）
4. プレビュー機能は環境変数`ENABLE_ROLE_PREVIEW`が`true`の場合のみ有効。本番環境では未設定のままにして無効化する想定

## 実装方針

- `lib/auth/role-context.tsx`：`RoleProvider`（Context Provider）と`useRole()`フック
  - `actualRole`（サーバーセッションの本当のrole）と`previewRole`（プレビュー時のみ有効なローカル状態、localStorageに保存）を持ち、有効な表示ロール（`role`）を算出する
  - `previewEnabled`が`false`のときは`previewRole`を無視し、常に`actualRole`を返す（本番で誤って有効化されないための二重の安全弁）
- `src/app/layout.tsx`（サーバーコンポーネント）で`auth()`からセッションを取得し、`RoleProvider`に`actualRole`と`previewEnabled`（`process.env.ENABLE_ROLE_PREVIEW === 'true'`）を渡す
- `src/components/layout/RolePreviewToggle/`：Header右上に表示するトグルUI。`previewEnabled`が`false`、またはログインしていない場合は何も表示しない
- 各画面（Shops/Sales/Materials/Items）は`useRole()`の`isAdmin`で登録・編集ボタンとフォームの表示を判定する。API呼び出し側のコードは変更していない（従来通り`requireAdmin()`が403を返す）

## なぜ「表示のみ切替・実権限は不変」にしたか

- プレビュー機能はあくまで「他のメンバーやクライアントにレビューしてもらう際、見た目を確認しやすくするための便宜的な機能」であり、権限設計そのものを変えるものではない
- もしプレビュー選択が実際のAPI権限にも影響する設計にすると、admin本人が誤って「メンバー視点」を選んだまま自分の編集操作までブロックされてしまう、あるいは実装ミスで権限判定がプレビュー状態と混ざり込むリスクがある
- [01-login.md](../01-login.md)の「3（フロント側の表示制御）はUXのため、4（サーバー側の再チェック）が本当の安全対策」という整理と一貫させ、プレビューは3の領域だけに閉じ込めた

## なぜ環境変数で本番無効化する設計にしたか

- この機能は開発・レビュー期間中だけ必要なものであり、本番公開後は不要（むしろ実際の利用者に「管理者/メンバー視点を切り替えられるボタン」が常時見えているのは混乱のもと）
- 環境変数1つで有効/無効を切り替えられるようにすることで、コードの削除・復元をせずに済む
- NODE_ENVによる自動判定（development/productionの違い）ではなく明示的な環境変数にしたのは、Vercel等でのレビュー用プレビューデプロイ（本番と同じビルド設定だがレビューしてほしい環境）でも意図的に有効化できるようにするため

## 関連
- [権限設計](../01-login.md)
- [decisions/08](./08-auth-js-v5-beta-and-manual-user-management.md)
- [目次に戻る](../README.md)
