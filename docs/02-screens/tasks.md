# ⑤ メンバーのタスク管理（TASKS）

> **実装状況**：2026/08/12実装済み。実装コードは`lib/data/tasks-repository.ts` / `src/app/tasks/page.tsx`、経緯は[decisions/37](../decisions/37-task-implementation-and-owner-based-permission.md)参照。

> **note（2026/08/12更新、[decisions/36](../decisions/36-tasks-and-idea-design-line-group-aware.md)参照）**
> メンバー間の日常の連絡は既存のグループチャットで行っているため、コメント機能（メンバー間のチャット風やり取り）はグループチャットと役割が重複するため廃止した。「誰が・何を・どのステータスで進めているか」の一覧性のみに絞る。

> **note（2026/08/13更新、[decisions/38](../decisions/38-member-task-self-registration.md)参照）**
> タスクの新規登録は当初admin限定だったが、「自分のタスクは自分で追加できた方が実用的」という判断で、memberも自分自身のタスクとして新規登録できるように変更した。memberが登録できるのは自分自身が担当者のタスクのみで、既存タスクの担当者・タスク名の編集は引き続きadmin限定。

**閲覧：全員 / 新規追加：member=自分自身のタスクのみ・admin=誰にでも割り当て可 / 進行ステータス変更：member=自分の担当タスクのみ・admin=全件 / 削除：member=自分の担当タスクのみ・admin=全件 / 既存タスクの担当者・内容の編集：管理者のみ**

日々の細かい制作スケジュール・進捗を一覧で把握するための裏方ページ。

## 機能
- タスクの新規追加（member=自分自身のタスクのみ、admin=誰にでも割り当て可能）、進行ステータスの変更、完了済みの履歴管理、削除

## 管理項目
- タスク名、担当者、進行ステータス（ready / doing / confirmation_waiting / pause / done）、タスク内容
  - **2026/10/01変更**：画面表記を「タスク内容」→「タスク名」、「メモ」→「タスク内容」に変更（納品後の修正。フォーム・表見出し・入力チェックの文言が対象）。データ項目名（`what`／`memo`）・スプレッドシートの列は変えていない
- 担当者（who）の指定：adminはユーザー一覧からのプルダウンで誰にでも割り当て可能。memberは新規登録時、担当者が自分自身に固定される（変更不可）
- 完了済み（done）のタスクも一覧に残し、グレーアウト等で区別する

## 関連
- データ型：[データの型：Task](../04-data-model.md#task実装済み)
- [TOP](./top.md)（タスクの状態一覧サマリーとして表示、詳細は本ページへ導線）
- [decisions/36](../decisions/36-tasks-and-idea-design-line-group-aware.md)（グループチャットとの役割分担・仕様確定の経緯）
- [decisions/38](../decisions/38-member-task-self-registration.md)（memberによる自分自身のタスク新規登録を可能にした経緯）
- [目次に戻る](../README.md)
