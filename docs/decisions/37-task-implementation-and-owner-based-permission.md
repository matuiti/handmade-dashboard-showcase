# 37. TASKS機能の実装と、「本人のみ編集可」権限パターンの追加

## 背景

[decisions/36](./36-tasks-and-idea-design-line-group-aware.md)でTASKSの仕様（コメント機能廃止・状態一覧のみ）を確定していたが、優先度が低い画面として着手を後回しにしていた（[README.md](../README.md)参照）。他の画面（Shop/Sale/Material/Item/Event）が一通り実装済みになったタイミングで、TASKSの実装に着手した。

## 実装内容

- `lib/data/tasks-repository.ts`：Task型・CRUD関数。スプレッドシート「Tasks」シートの列は`A:id B:who C:what D:state E:memo F:createdAt`
- `src/app/api/tasks/route.ts`・`src/app/api/tasks/[id]/route.ts`：APIルート
- `src/app/tasks/page.tsx`：一覧・登録・編集・削除・ステータス変更を行う画面
- `src/app/home/components/TasksSection/index.tsx`：TOPのサマリー表示（進行中タスクの一覧、完了は除外）。EventsSectionと同様、TOPは「見るだけ」（[decisions/02](./02-why-top-view-only.md)）のため編集導線は置かない
- ナビゲーションに「タスク」を追加（`src/components/layout/nav-items.ts`）
- 旧ダミー型定義`src/types/tasks.ts`（`comments`を含む旧仕様のダミーデータ）は、Item/Material等と同じ扱いで削除した（実装済みの型は`lib/data/`側を正とする方針）

## 新しい権限パターン：「admin=全件、本人のみ=自分の担当分だけ」

これまでのマスタ（Shop/Material/Item等）は「閲覧は全員、編集はadmin限定」の一択だったが、TASKSは仕様上「ステータス変更・削除はmember=自分の担当タスクのみ・admin=全件」という、ログイン中の本人と対象データの所有者が一致するかで許可判定が変わる、初めてのパターンになる。

これに対応するため、`lib/auth/require-admin.ts`に`requireAdminOrOwner(ownerEmail)`を追加した。既存の`requireAdmin()`と同様、APIルート側で「拒否ならNextResponseを返し、許可ならnullを返す」形にしている。担当者(`who`)・タスク内容(`what`)の変更自体はadmin限定のままとし、本人が変更できるのはステータス（`state`）と削除のみに絞った（画面仕様の機能一覧に厳密に合わせるため）。

このパターンは[decisions/36](./36-tasks-and-idea-design-line-group-aware.md)で仕様確定済みのIdea機能（登録は全員可、編集・削除はadmin=全件・member=自分の登録分のみ）でもそのまま使える想定。

## 権限表示（who）の扱い

`/api/users`（ユーザー一覧）はメールアドレスを含むためadmin限定のAPI（[decisions/16](./16-users-crud-and-delete-for-masters.md)）。TASKS一覧では、admin時のみユーザー一覧を取得して担当者名を表示し、member時は`Task.who`（メールアドレス）をそのまま表示する。Task型自体が`who`をメールアドレスとして持つ設計（[04-data-model.md](../04-data-model.md)）であり、閲覧が全員に開かれている以上、担当者のメールアドレスが見えること自体は仕様通りの挙動。

## 未実施

- スプレッドシート側への「Tasks」シート作成（ユーザー側で実施）
- ブラウザでの実機確認（ブラウザ操作ツールが利用できないため未実施。ユーザー側での確認を依頼）
