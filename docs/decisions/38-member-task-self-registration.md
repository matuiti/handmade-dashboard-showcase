# 38. memberによるタスクの自分自身の新規登録を可能にした

## 背景

[decisions/37](./37-task-implementation-and-owner-based-permission.md)でTASKSを実装した際、タスクの新規登録はadmin限定とした（member向けはステータス変更・削除のみ）。作家に新機能を報告する過程で、「タスクの追加はメンバーが自分で作成可能ではなかったか」という指摘を受けた。改めて確認したところ、実装上は新規登録がadmin限定のままだったため、仕様を見直した。

## 決定

タスクの新規登録をmemberにも開放する。ただし、メンバーのタスクをadminがすべて把握できなくなると一覧の意味が薄れるため、無制限に他人のタスクを作れるようにはせず、次のように役割を分ける。

- **admin**：従来どおり、ユーザー一覧から誰にでも担当者を割り当てて新規登録できる
- **member**：自分自身のタスクとしてのみ新規登録できる。登録フォームの「担当者」は選択式ではなく自分に固定表示とし、サーバー側（`POST /api/tasks`）でも、ログイン中の本人のメールアドレスに`who`を強制的に上書きする（クライアント側の値は信用しない）

既存タスクの担当者(`who`)・タスク内容(`what`)の編集（`PUT`、一覧の「編集」ボタン）は、[decisions/37](./37-task-implementation-and-owner-based-permission.md)の方針どおりadmin限定のまま変更しない。memberが既存タスクに対して行えるのは、自分が担当のタスクのステータス変更・削除のみ。

## 実装

- `src/app/api/tasks/route.ts`のPOSTハンドラ：`requireAdmin()`による全拒否をやめ、ログイン済みであれば通す形に変更。admin以外の場合は、リクエストボディの`who`を無視してセッションのメールアドレスに上書きする（`src/app/api/ideas/route.ts`の登録者自動セットと同じ考え方）
- `src/app/tasks/page.tsx`：「＋ タスクを登録」ボタン・登録フォームの表示をadmin限定から全員に変更。フォーム内の「担当者」欄は、adminはこれまでどおりのプルダウン、memberは自分のメールアドレスを表示するだけの読み取り専用表示に出し分ける

## 関連

- [decisions/36](./36-tasks-and-idea-design-line-group-aware.md)（TASKSの仕様確定の経緯）
- [decisions/37](./37-task-implementation-and-owner-based-permission.md)（TASKS実装、admin=全件・本人=自分の担当分のみという権限パターンの初出）
- [02-screens/tasks.md](../02-screens/tasks.md)
