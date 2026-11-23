# データの型について

> **note**
> ここに書いている型は、実装が始まったら `src/types/` 配下の実際の `.ts` ファイルに移すのが理想です。コードとドキュメントで同じ情報を二重に持つと、片方だけ直して忘れる、ということが起きやすいためです。実装済みの型は「説明＋実装ファイルへのリンク」だけに絞り、詳細はコード側を正とすること。

## User（実装済み）

ユーザーマスタ（認証・認可の鍵）。実装コードは `lib/data/users-repository.ts` を参照。

> **外部リポジトリからの参照契約**：`email`/`name`/`role`は、姉妹リポジトリ「在庫チェックアプリ」（旧：在庫管理アプリ。handmade-inventory）から読み取り専用（Viewer共有）で参照される（ログイン許可判定用。[decisions/27](./decisions/27-inventory-management-app-terminology-and-priority-shift.md)・[decisions/28](./decisions/28-inventory-app-item-material-recording-design.md)参照）。この3列の意味・並び順を変更する場合は、handmade-inventoryリポジトリの`docs/CONTEXT.md`・`lib/data/users-repository.ts`も合わせて確認・更新すること。

- 一覧・メールアドレス検索・登録・更新・削除まで実装済み（`/users`画面。管理者限定）。[decisions/08](./decisions/08-auth-js-v5-beta-and-manual-user-management.md)で採用していた「管理者がスプレッドシート上で直接編集する運用」は、[decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)によりGUI完結に置き換わった
- `id`は持たない。`email`をキーとして扱う（更新時もemailは変更不可）
- 自分自身の削除、および自分自身をadmin以外へ変更することはサーバー側で禁止（Users管理画面への入口を失わないための安全策）
- Usersの一覧（GET含む）は他マスタと異なりmemberには公開しない（メールアドレス等の個人情報を含むため）管理者限定

```typescript
type User = {
  email: string; // Googleログインのメールアドレス
  name: string; // アプリ内表示名
  role: 'admin' | 'member'; // 権限
};
```

関連：[権限設計](./01-login.md) / [decisions/08](./decisions/08-auth-js-v5-beta-and-manual-user-management.md) / [decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)

---

## Shop（実装済み）

店舗の基本情報。実装コードは `lib/data/shops-repository.ts` を参照。

```typescript
type Shop = {
  id: string;
  shopName: string;
  commissionRate: number; // 販売手数料率（%）
  membershipFee: number; // 年会費
  closingDay: string; // 締め日（例: "20日", "月末"）
  tel: string;
  address: string;
  contractStartedAt: string; // 取引開始日（"YYYY-MM-DD"）。未入力の場合は空文字
  contractEndedAt: string; // 取引終了日（"YYYY-MM-DD"）。取引継続中は空文字
  managerInfo: { name: string; tel: string; memo: string };
  memo: string; // 店舗メモ（店の特徴などの自由記述）
  depositCycle: string; // 振込日（表示ラベルは「振込日」。例:「翌月末」）
  lastVisitedAt: string; // 前回訪問日（"YYYY-MM-DD"）。未入力の場合は空文字
  salesMergedIntoShopId: string; // 売上金額のまとめ先の店舗id（P列）。通常の店舗は空文字
};
```

- 基本情報（店舗名、住所、担当者情報）、契約情報（販売手数料率、年会費、締め日、取引開始日／終了日、振込日）、自由記述メモを保持
- 一覧表示・新規登録・更新（全項目editable）・削除まで実装済み。編集UIは他マスタ（Supplier等）と同じ「一覧表の『編集』ボタン→登録フォームを編集モードで開く」方式（[decisions/20](./decisions/20-shop-full-edit-and-last-visited-column.md)）。削除は、この店舗を参照するSaleが存在する場合はブロックする（[decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)）
- [decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)を受け、契約条件としての`depositCycle`（例:「翌月末」。`closingDay`と同様の文言形式）を追加済み（2026/08/07）。一覧表には「振込日」を追加する一方、「年会費」「住所」「電話番号」「担当者情報」「店舗メモ」は詳細情報リンク（`ShopDetailPanel`）の奥にしまう表示に変更した
- 実機確認後のフィードバックを受け（2026/08/07）、`contractEndedAt`（取引終了日。継続中は空文字）を追加。「取引開始日」単体ではなく「取引期間」として開始日〜終了日で把握できるようにした。あわせて、取引終了済み（`contractEndedAt`が今日以前）の店舗は一覧表でグレーアウト＋「終了」バッジ表示にした
- 2026/10/01、`salesMergedIntoShopId`（P列。売上金額のまとめ先）を追加（[decisions/54](./decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）。明細がまとまっている店舗（店舗B→店舗A）では、まとめられた側のSaleは金額0で個数・メモだけを持ち、TOPではまとめ先と1系列「店舗A＋店舗B」で集計する（手数料率はまとめ先のもの）。まとめは1段だけで、自分自身・他にまとめられている店舗はまとめ先にできず、他の店舗のまとめ先になっている店舗は削除できない（`shops-repository.ts`で検証）
- 2026/08/08、作家との打ち合わせを受け`lastVisitedAt`を追加し、あわせて`updateShop`／`PUT /api/shops/[id]`を新規実装（[decisions/19](./decisions/19-artist-meeting-2026-08-08-field-adjustments.md)）。直後の追加要望を受け、編集UIを`lastVisitedAt`のみの限定版から全項目editableな標準フォームに変更し、`lastVisitedAt`はUI表示ラベルを「前回訪問日」に改め、詳細情報パネルではなく一覧表の列として表示するよう変更した（[decisions/20](./decisions/20-shop-full-edit-and-last-visited-column.md)）

関連：[SHOPS & SALES](./02-screens/shops-sales.md) / [decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md) / [decisions/19](./decisions/19-artist-meeting-2026-08-08-field-adjustments.md) / [decisions/20](./decisions/20-shop-full-edit-and-last-visited-column.md)

---

## Sale（実装済み）

売上履歴。実装コードは `lib/data/sales-repository.ts` を参照。

作家ヒアリングを受け、原価・利益の精緻な自動計算を諦めてシンプルな入力に統一した
（[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)、2026/08/07）。

```typescript
type Sale = {
  id: string;
  shopId: string; // shops.id と紐付け
  targetMonth: string; // 対象月（例: "2026-07"）。シートには文字列として保存し（先頭に'を付けて書き込む）、読み込み時に"YYYY-MM"へ正規化する（"2026-7"等の過去の行も同じ月として扱う。2026/10/01）
  quantity: number; // 該当月・該当店の合計個数
  totalSales: number; // 売上金額
  otherExpenses: number; // 諸経費（バーコードシール代など。2026/09/29にUIラベルの例示を変更済み、データ構造は変更なし）。2026/10/01〜、表示・集計する売上金額から手数料とあわせて差し引く（decisions/54）
  memo: string;
  createdAt: string;
};
```

- 「しっかり入力／ザックリ入力」の2モード切り替えは廃止し、単一の入力方法に統一（[decisions/04](./decisions/04-why-two-sale-input-modes.md)を覆す。[用語集](./glossary.md)も参照）
- `itemId` / `unidentifiedItemName` / `soldAt` / `depositDate` / `commissionFee` / `totalCost` / `totalNetProfit`は廃止。**Saleは商品（Item）と一切紐付かない**
- 販売手数料が知りたい場合は保存せず、Shopの販売手数料率（`commissionRate`）を都度参照する運用
- `createdBy`は持たせない（編集可能な担当者が実質1名のみのため）
- 一覧・新規登録・更新・削除まで実装済み。1店舗・1対象月につき1件が原則のため、入力ミスの訂正は新規登録ではなく更新（一覧の「編集」ボタン）を使う運用（[decisions/13](./decisions/13-sale-update-for-shop-month-uniqueness.md)）。一覧は対象月で絞り込めるUI（`src/app/sales/page.tsx`）。Saleは他のマスタから参照されないため、削除に参照チェックはない（[decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)）
- TOP側の集計（`lib/data/sales-summary.ts`）も、Saleが商品と紐付かなくなったことに伴い原価・粗利・利益・カバー率ロジックを廃止し、売上のみの集計にしている

関連：[SHOPS & SALES](./02-screens/shops-sales.md) / [用語集](./glossary.md) / [decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)（[decisions/04](./decisions/04-why-two-sale-input-modes.md)は廃止） / [decisions/13](./decisions/13-sale-update-for-shop-month-uniqueness.md)

---

## ShopStatusLog（未実装）

店舗在庫状況（棚卸しによる実数上書きに対応）

> **旧仕様（廃止予定）**：2026/09/29、在庫アプリが「在庫チェックアプリ」（各店舗にちゃんと商品があるかを、ざっくり残量で記録する）に縮小されたため、ダッシュボード側ではこの型を作らない方針（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)）。

```typescript
type ShopStatusLog = {
  id: string;
  shopId: string;
  itemId: string;
  allocatedQuantity: number; // 理論上の委託在庫数（納品数ベース）
  actualQuantity?: number; // 棚卸し時に確認できた店舗のリアルな実在庫数
  lastCheckedAt: Date; // 精算書確認・棚卸し日
  memo: string;
};
```

将来の棚卸し差分による自動算出ロジックは、在庫アプリの構想メモ（公開版には含めていない）で検討していた（現時点では未採用）。

関連：[SHOPS & SALES](./02-screens/shops-sales.md) / [ITEMS](./02-screens/items.md)

---

## Item（実装済み）

作品ごとの商品カタログ。実装コードは `lib/data/items-repository.ts` 参照。

> **外部リポジトリからの参照契約**：`id`/`name`/`price`/`memo`/`thumbnailUrl`は、姉妹リポジトリ「在庫管理アプリ」（現：在庫チェックアプリ。handmade-inventory）から読み取り専用（Viewer共有）で参照される（[decisions/27](./decisions/27-inventory-management-app-terminology-and-priority-shift.md)・[decisions/28](./decisions/28-inventory-app-item-material-recording-design.md)参照）。この5列の意味・並び順（`Items!A2:E`）を変更する場合は、handmade-inventoryリポジトリの`docs/CONTEXT.md`・`lib/data/items-repository.ts`も合わせて確認・更新すること。
>
> **ジャンル（2026/09/29追加、[decisions/43](./decisions/43-item-genres-and-genre-tile-layout.md)）**：上記の参照契約を壊さないよう、`genreId`は末尾の**F列**に追加した（`Items!A2:F`）。在庫チェックアプリがジャンル別タイルを作る時は、F列と下記の[Genre](#genre実装済み)（`Genres!A2:C`）を読む。

- `category` / `tags` / `workflow`は今回も見送り
- 一覧表示・新規登録・更新・削除まで実装済み。材料の紐付け（ItemRecipe）は2026/09/29に廃止した（[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）
- 作家ヒアリングを受け、原価計算まわりを全て廃止しシンプルなカタログにした（[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)、2026/08/07）

```typescript
type Item = {
  id: string;
  name: string;
  price: number; // 販売価格
  memo: string;
  thumbnailUrl: string; // サムネイル画像のURL（Google Drive）。未設定は空文字
  genreId: string; // 所属ジャンル（Genre.id）。未設定は空文字＝「未分類」（2026/09/29追加）
};
```

- `genreId`が空、または削除済みのジャンルを指している商品は「未分類」として扱う。1商品に1ジャンル

- `materialCost` / `laborCost` / `totalCost` / `grossProfit`は廃止（厳密な原価管理を諦めたため。[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)参照）
- 具体的な材料費などを残したい時はメモに書き残す運用とする
- 同日、保留していたサムネイル画像を実装。保存方式はGoogle Driveに正式決定した（[decisions/23](./decisions/23-thumbnail-image-google-drive-decision.md)）。登録・編集フォームでファイルを選択するとローカルプレビューのみ表示し、フォーム保存が確定したタイミングで初めて`POST /api/items/thumbnail`でDriveへアップロードして`thumbnailUrl`に保存する（キャンセル時にDrive上へ無駄なファイルが残らないための設計）。当初はSheets接続と同じサービスアカウント方式を想定していたが、サービスアカウントには保存容量がなく新規ファイルを作成できないという制約が実装時に判明し、OAuth方式（開発者本人のDrive容量を使う）に変更した（詳細はdecisions/23参照）

> **旧仕様（廃止予定）**：下の`ItemStock`は、在庫数を計算する旧・在庫管理アプリ構想に基づく型。2026/09/29、在庫チェックアプリは在庫数を計算しない方針になったため、ダッシュボード側では作らない（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)）。

```typescript
// 商品の在庫・売れ行き（リアルタイム集計用。未着手）
type ItemStock = {
  itemId: string;
  onHandQuantity: number; // 手持ち在庫数
  onConsignmentQuantity: number; // 委託在庫数（各shopの合計）
  totalSoldQuantity: number; // 累計売れ行き数
  updatedAt: Date;
};
```

関連：[ITEMS](./02-screens/items.md) / [decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md) / [decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md) / [decisions/19](./decisions/19-artist-meeting-2026-08-08-field-adjustments.md) / [decisions/23](./decisions/23-thumbnail-image-google-drive-decision.md) / [decisions/43](./decisions/43-item-genres-and-genre-tile-layout.md)

---

## Genre（実装済み）

商品のジャンル（2026/09/29追加）。商品ページのタイル表示と、在庫チェックアプリのアイテム選択タイルの分類に使う。実装コードは `lib/data/genres-repository.ts` 参照。

```typescript
type Genre = {
  id: string;
  name: string; // ジャンル名（タイル中央に表示）
  imageUrl: string; // タイル背景画像のURL（Google Drive）。未設定は空文字
};
```

- スプレッドシートは`Genres`シート（列：A:id / B:name / C:imageUrl）。**シート上の行の順番がそのままタイルの並び順**で、並び順の列は持たない（並べ替え時はシート全体を書き直す）
- `Genres`シートが無ければ、最初のジャンル登録時にアプリが自動で作成する（`sheets-client.ts`の`ensureSheet`）
- 削除すると、属していた商品の`genreId`を空文字（未分類）に戻す。画像はDriveからも削除する
- 背景画像は商品サムネイルと同じDriveフォルダ・同じアップロードAPI（`POST /api/items/thumbnail`）を使う
- **外部リポジトリからの参照契約**：在庫チェックアプリ（handmade-inventory）が読み取り専用で参照する想定。列の意味・並び順（`Genres!A2:C`）や「行順＝並び順」の扱いを変える場合は、handmade-inventory側も確認・更新すること

関連：[ITEMS](./02-screens/items.md) / [decisions/43](./decisions/43-item-genres-and-genre-tile-layout.md)

---

## Supplier（実装済み）

仕入先マスタ。実装コードは `lib/data/suppliers-repository.ts` を参照。

- 仕入先名・URL・メモを保持。一覧表示・新規登録・更新・削除まで実装済み
- 2026/09/29、材料ページを「仕入れ先」ページ（`/suppliers`）に改称・縮小した。画面上の表記は「仕入れ先」に統一している（データ型・コード上の名前は`Supplier`のまま）。材料マスタの廃止により他から参照されなくなったため、削除は常に可能（以前は参照するMaterialがあればブロックしていた。[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）

関連：[仕入れ先](./02-screens/suppliers.md) / [decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)

---

## PurchaseMemo（実装済み）

仕入先マスタとは別の、単発・少量の買い物用の自由文メモ（UI表示ラベル：「自由メモ」。2026/09/29に「その他の仕入れメモ」から改称、[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）。実装コードは `lib/data/purchase-memos-repository.ts` を参照。

```typescript
type PurchaseMemo = {
  id: string;
  note: string; // 買ったもの・買った場所など自由文
  createdAt: string; // 記録日（登録時にサーバー側で自動設定。編集不可。"YYYY-MM-DD"）
};
```

- 2026/08/11、「仕入先」という言葉には“継続して取引する相手”というイメージが強く、単発・少量の買い物を仕入先として登録しづらい、という気づきから追加（[decisions/32](./decisions/32-purchase-memos-for-informal-small-purchases.md)）
- 「自由文の履歴を積み上げる」軽量な考え方。特定のSupplierには紐付けない
- `createdAt`はユーザーが編集できない（登録時に自動設定）。日付入力の手間をかけさせない設計
- 一覧取得はログイン済みなら誰でも可、登録・更新・削除はadmin限定

関連：[仕入れ先](./02-screens/suppliers.md) / [decisions/32](./decisions/32-purchase-memos-for-informal-small-purchases.md)

---

## （廃止済み）Material / ItemRecipe

材料マスタ（Material）と、商品⇔材料の紐付け（ItemRecipe）。2026/09/29にダッシュボードから廃止し、コード（`materials-repository.ts`・`item-recipes-repository.ts`・`/api/materials`系）も削除した（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）。導入の経緯は[decisions/07](./decisions/07-item-recipe-and-material-cost-calculation.md)・[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)・[decisions/29](./decisions/29-item-recipe-already-satisfies-inventory-consumption-request.md)参照。

- スプレッドシートの`Materials`（A:id B:name C:supplierId D:memo E:size）・`ItemRecipes`（A:itemId B:materialId C:requiredQuantity）シートは**残している**。作り直し前の在庫アプリ（handmade-inventory）が読み取り専用で参照しているため。在庫チェックアプリへの作り直しが済んだら削除を判断する
- ダッシュボードはもうこの2シートを更新しない。商品を削除しても`ItemRecipes`の該当行は残る

---

## Task（実装済み）

タスク（複数人での進捗共有）。実装コードは `lib/data/tasks-repository.ts` を参照。

> **note（2026/08/12更新、[decisions/36](./decisions/36-tasks-and-idea-design-line-group-aware.md)参照）**
> メンバー間の日常の連絡は既存のグループチャットで行っているため、コメント機能（`comments`）はグループチャットと役割が重複するとして廃止した。

```typescript
type Task = {
  id: string;
  who: string; // 担当者のUser.email
  what: string; // 画面表記は「タスク名」（2026/10/01に「タスク内容」から変更）
  state: 'ready' | 'doing' | 'confirmation_waiting' | 'pause' | 'done';
  memo: string; // 画面表記は「タスク内容」（2026/10/01に「メモ」から変更）
  createdAt: Date;
  updatedAt: Date; // ステータス変更・編集のたびにサーバー側で更新（2026/08/13追加）
};
```

- 権限：閲覧は全員。新規登録は全員可（adminはユーザー一覧から誰にでも担当者を割り当て可能。memberは自分自身のタスクとしてのみ登録でき、`who`はサーバー側でログイン中の本人のメールアドレスに強制される。[decisions/38](./decisions/38-member-task-self-registration.md)、2026/08/13）。ステータス変更・削除はmember=自分が担当のタスクのみ、admin=全件。担当者(`who`)・タスク名(`what`)・タスク内容(`memo`)の変更（既存タスクの編集）はadmin限定（member向けの操作は自分のタスクの新規登録・ステータス変更・削除のみ。[02-screens/tasks.md](./02-screens/tasks.md)の機能一覧に準拠）
- サーバー側の権限チェックは`lib/auth/require-admin.ts`の`requireAdminOrOwner`（admin=全件、本人メールアドレス=自分の担当分のみOK）を使う。「admin=全件、本人のみ=自分の分だけ」という権限パターンが初めて出てきたため、Ideaなど今後の同種機能でも再利用できるよう汎用ヘルパーとして切り出した
- 完了済み（`state: 'done'`）のタスクも一覧から消さず、グレーアウト等で区別して残す。一覧の並びは未完了を登録順（古い順）、完了済みを`updatedAt`が新しい順（＝完了操作が新しい順）で下部にまとめる
- 一覧・スプレッドシート「Tasks」シートの列構成：`A:id B:who C:what D:state E:memo F:createdAt G:updatedAt`
- 担当者の表示名：`who`はメールアドレスだが、一覧では名前を表示したい（実機フィードバック、2026/08/13）。`/api/users`自体は個人情報を含みadmin限定（[decisions/16](./decisions/16-users-crud-and-delete-for-masters.md)）のため、`GET /api/tasks`のレスポンス内でサーバー側があらかじめ`who`→ユーザー名を解決し、`whoName`という追加フィールドとして返す（`Task`型自体には`whoName`は含めない。API層だけの表示用フィールド）。担当者選択プルダウン（新規登録・編集フォーム）は引き続きadmin限定で`/api/users`を直接使う
- TOPの`TasksSection`では、担当者名を角丸+背景色付きのラベル風バッジで表示する。ユーザーごとに必ず異なる色になるよう、`GET /api/tasks`がUsersシートをメールアドレス順に並べた位置を`whoColorIndex`として同様に付与し、`lib/task-user-badge.ts`の固定8色パレット（ステータスバッジの色相とは重複しないよう選定）にマッピングする

関連：[TASKS](./02-screens/tasks.md) / [TOP](./02-screens/top.md) / [decisions/36](./decisions/36-tasks-and-idea-design-line-group-aware.md) / [decisions/37](./decisions/37-task-implementation-and-owner-based-permission.md)

---

## Event / EventImage（実装済み）

イベント管理機能で使う型。[decisions/34](./decisions/34-event-management-feature-design.md)の初版設計を、実装後レビュー（[decisions/35](./decisions/35-event-management-review-refinements.md)、2026/08/12）を受けて見直した内容が`lib/data/events-repository.ts`・`event-images-repository.ts`に実装済み。スプレッドシート側の列移行（一度きりの移行スクリプト`scripts/migrate-events-fields.mjs`をユーザーが実行。スクリプトはコミットしていない）も完了済み（2026/09/29にテスト用スプレッドシートの見出し行で確認。`Events`はA:id〜J:createdAtの10列〔2026/10/01にK〜M列の売上項目を追加、下記参照〕、`EventImages`はA:id〜E:createdAtの5列。`EventImages`のF1に残っていた移行時の名残の見出しも2026/09/29にユーザーが削除済み）。

```typescript
type Event = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date; // 単日開催の場合はstartDateと同じ値
  where: string; // 会場情報：場所
  venueContact: string; // 会場情報：会場の連絡先（旧contactInfo）
  personInCharge: string; // 先方担当者情報：先方担当者名（「担当者」から改称）
  personContact: string; // 先方担当者情報：先方担当者の連絡先（新設・任意）
  memo: string; // 出展方法・当日の記録・反省点など自由記述で一本化
  createdAt: Date;
  // 以下はイベントの売上（decisions/53）。null＝未記録（空欄。0とは区別する）
  salesAmount: number | null; // K列：売上金額（円・諸経費を引く前）。販売手数料の概念はない。表示・集計では諸経費を差し引く（decisions/54）
  salesQuantity: number | null; // L列：個数（イベント全体の合計）
  salesExpenses: number | null; // M列：諸経費（出展料など。2026/10/01〜は表示・集計で売上金額から差し引く。空欄は0扱い）
};

type EventImage = {
  // 「別シートに1:多で持つ子テーブル」の構成
  id: string;
  eventId: string;
  url: string; // Google Drive（decisions/23と同方式）
  memo: string; // その画像に関するメモ
  createdAt: Date;
  // isThumbnail は廃止（代表画像の概念自体を削除。decisions/35）
};
```

- 売上3項目（`salesAmount`・`salesQuantity`・`salesExpenses`）は2026/10/01に追加（[decisions/53](./decisions/53-event-sales-and-drop-shop-share-mode.md)のステップ2）。スプレッドシートの空欄は「未記録」（`null`）として0と区別する。「売上を記録済みか」は`salesAmount`が`null`でないかで判断する。APIは0以上の数値以外を400で弾く。TOPの売上集計では開催開始日（`startDate`）の月に計上する（ステップ3で実装予定）

- 権限：登録・編集・削除はadmin限定、閲覧は全員（他マスタと統一）
- 画像はGoogle Drive OAuth方式（decisions/23と同方式）を流用。Event削除時はEventImageの行・Drive上のファイルも道連れ削除する
- 過去のイベントも記録として残す（削除しない運用）

関連：[イベント管理](./02-screens/events.md) / [TOP](./02-screens/top.md) / [decisions/34](./decisions/34-event-management-feature-design.md) / [decisions/35](./decisions/35-event-management-review-refinements.md)

---

## Idea（実装済み）

「いつかこんなことしたらいいかも」という、作家活動に関する気楽なアイデアメモ（2026/09/29に位置づけの言い回しを変更。旧：新作の着想や使いたい材料などを自由に書き残すブレスト用メモ）。設計の経緯は[decisions/36](./decisions/36-tasks-and-idea-design-line-group-aware.md)参照。

```typescript
type Idea = {
  id: string;
  who: string; // 登録者。User.email等。ログイン中ユーザーから自動セット（手入力ではない）
  idea: string;
  createdAt: Date; // 自動セット
};
```

- 権限：閲覧・新規登録は全員。編集・削除はadmin=全件、member=自分が登録したもののみ
- サーバー側の権限チェックは`lib/auth/require-admin.ts`の`requireAdminOrOwner`（Task実装時に切り出した汎用ヘルパー。[decisions/37](./decisions/37-task-implementation-and-owner-based-permission.md)参照）をそのまま再利用
- 一覧の並び順：新しい順
- 一覧・スプレッドシート「Ideas」シートの列構成：`A:id B:who C:idea D:createdAt`
- 画面構成：独立ページ（[アイデア管理](./02-screens/ideas.md)、`/ideas`）で全件一覧、[TOP](./02-screens/top.md)には直近3件程度をカード表示（`IdeasSection`）
- 一覧では登録者(who=メールアドレス)ではなく名前で表示するため、`GET /api/ideas`がサーバー側でUsersシートと突き合わせて`whoName`を付与して返す（Task実装時と同じパターン）

関連：[アイデア管理](./02-screens/ideas.md) / [TOP](./02-screens/top.md) / [decisions/36](./decisions/36-tasks-and-idea-design-line-group-aware.md)

---

## 関連

- [目次に戻る](./README.md)
