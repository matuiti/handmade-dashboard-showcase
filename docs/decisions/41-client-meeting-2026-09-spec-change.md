# 41. クライアント打ち合わせ（2026/09）を受けた大幅な仕様変更

- 日付：2026/09/29（ドキュメント反映日。コードは未変更）
- 状態：**方針決定・ドキュメント反映済み。ダッシュボード側の実装はすべて完了**（来店メモ廃止＝PR #54、仕入れ先への改称・材料マスタ/ItemRecipe廃止＝PR #55〔[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)〕、ジャンル追加＝PR #56〔[decisions/43](./43-item-genres-and-genre-tile-layout.md)〕、イベントの操作列・ナビ改称＝PR #57、諸経費ラベル・アイデアの文言・電卓の自動追記廃止＝PR #58。いずれも2026/09/29マージ）。在庫チェックアプリの作り直し（handmade-inventory側）も完了。両アプリのスマホ用ショートカットアイコンは仮デザインで実装済み（ダッシュボードは[decisions/48](./48-home-screen-shortcut-icon.md)、正式な絵柄はクライアント確認待ち）
- 変更前の基準点：Gitタグ `before-spec-change`（本リポジトリ・handmade-inventoryの両方に作成済み）

## 背景

クライアント（作家）との打ち合わせで、アプリの方針が大きく変わった。ダッシュボードは「使われていない・分かりにくい機能を削り、残す機能の見た目・文言を分かりやすくする」方向、姉妹アプリの在庫管理アプリは「在庫チェックアプリ」に改称し、**各店舗にちゃんと商品があるかを確認できればよい**という目的に絞って大幅に縮小する。

本ファイルではダッシュボード側に関係する内容を扱う。在庫チェックアプリ側の詳細はhandmade-inventoryリポジトリの`docs/decisions/17-rescope-to-stock-check-app.md`を参照。

## 打ち合わせで出た要望（原文の要旨）

- スマホにショートカットアイコンがほしい
- 売上：計算結果をメモに自動出力する機能は不要／諸経費の「（★）」部分を「バーコードシール代等」など分かりやすくする／使用材料は不要
- 店舗：来店メモは不要
- 材料：ページ名を「仕入れ先」に変更し、ページ内をざっくりカット（仕入れ先のリンクとメモだけでよさそう）
- イベント：編集・削除ボタンを外に出す
- アイデア：タイトル周辺の文が分かりづらいので、「いつかこんなことしたらいいかも」的な作家活動に関する気楽なアイデアメモ、のような文に変更
- 在庫アプリ：名前を「在庫チェックアプリ」に変更し全体を大幅カット（詳細はhandmade-inventory側）

## 解釈と決定（開発者への確認結果、2026/09/29）

話し言葉のままでは曖昧だった点は、以下のとおり開発者に確認して決めた。

| 要望 | 決定内容 |
|---|---|
| スマホのショートカットアイコン | **ダッシュボード・在庫チェックアプリの両方**で、スマホのホーム画面に追加できるアイコンを用意する（→ 2026/09/29、Webアプリマニフェスト＋`next/og`で生成するアイコン画像で仮デザイン実装済み。[decisions/48](./48-home-screen-shortcut-icon.md)） |
| 売上：計算結果をメモに自動出力 | 「商品から計算する」電卓自体と、個数・売上金額への転記は**残す**。**内訳テキストをメモ欄へ自動追記する部分だけ廃止**（2026/10/01追記：[decisions/54](./54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)で、金額なし・商品名と個数だけの形でメモ出力を復活させる方針に変更） |
| 売上：諸経費（★） | 入力欄ラベルの例示を「ラベル台紙代など」→「**バーコードシール代など**」に変更（文言はAI案。クライアントに見せて調整可） |
| 売上：使用材料 不要 | 売上ページには「使用材料」が無いため確認したところ、**商品ページの「使用材料」**（一覧の列と、編集画面の材料紐付け＝ItemRecipe）を指すと判明。廃止予定 |
| 店舗：来店メモ 不要 | 来店メモ（`ShopVisitMemo`）機能を廃止予定 |
| 材料→仕入れ先 | ナビ・ページ名を「**仕入れ先**」に改称。残すのは仕入先（名前・URL・メモ）と「その他の仕入れメモ」（`PurchaseMemo`）。**材料マスタ（`Material`）自体も廃止予定**（上の「使用材料」廃止に伴いItemRecipeも不要になり、在庫チェックアプリでも材料は扱わなくなるため） |
| イベント：編集・削除ボタンを外に出す | 現状は一覧表の一番右の列にあり、スマホでは表を横スクロールしないと見えない。**スマホでも横スクロールなしで見える位置**に移す（行の左側・イベント名の近くなど。具体的な配置は実装時に決める） |
| アイデア：タイトル周辺の文 | `/ideas`の見出し下の説明文（と見出し）を「いつかこんなことしたらいいかも、という作家活動に関する気楽なアイデアメモ」の方向に変更（文言はAI案） |
| 在庫チェックアプリのジャンル別タイル | ダッシュボードの**商品マスタ（`Item`）に「ジャンル」項目を追加**し、在庫チェックアプリはそれを読み取ってタイルを分ける。ジャンル名の具体例は未定 |

## 廃止予定（旧仕様）一覧

ドキュメント上は削除せず「旧仕様（廃止予定）」として区別している。

- SALES：電卓の「内訳テキストをメモへ自動追記」（[decisions/31](./31-artist-feedback-2026-08-11-number-input-ab-shop-invoice-material-clarity.md)で追加したもの） → **2026/09/29廃止済み**（PR #58）
- SHOPS：来店メモ（`ShopVisitMemo`、`ShopMemoPanel`、`/api/shop-visit-memos`系、[decisions/21](./21-shop-visit-memo-renamed-to-visit-notes.md)・[22](./22-shop-visit-memo-month-filter-and-edit-delete.md)）→ **2026/09/29廃止済み**（コードから削除。`ShopVisitMemos`シートは当面残して参照しないだけにしている）
- ITEMS：一覧の「使用材料」列、編集画面の材料紐付けミニテーブル（`ItemRecipe`、[decisions/07](./07-item-recipe-and-material-cost-calculation.md)・[29](./29-item-recipe-already-satisfies-inventory-consumption-request.md)） → **2026/09/29廃止済み**（[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）
- MATERIALS：材料マスタ（`Material`）の一覧・登録・更新・削除、登録フォームの梱包資材ヒント（[decisions/31](./31-artist-feedback-2026-08-11-number-input-ab-shop-invoice-material-clarity.md)）、商品編集画面の「選択肢に無い材料は材料ページで登録する ↗」リンク → **2026/09/29廃止済み**（[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）
- `ShopStatusLog`（未実装の将来構想）：在庫チェックアプリ側で別の形（ざっくり残量の記録）に置き換わるため、ダッシュボード側では作らない

## 新規追加・変更予定一覧

- 両アプリ共通：スマホ用ショートカットアイコン
- ITEMS：`Item`にジャンル項目（列名は仮に`genre`）を追加。在庫チェックアプリから読み取り専用で参照される → **2026/09/29実装済み**（ジャンルは自由に登録できるマスタ`Genres`とし、商品は`Items`のF列`genreId`で紐づける。商品ページもジャンル別のタイル表示にした。[decisions/43](./43-item-genres-and-genre-tile-layout.md)）
- 仕入れ先（旧MATERIALS）：ページ名・ナビ名の変更、ページ内容の縮小 → **2026/09/29実装済み**（URLも`/suppliers`に変更。[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）
- SALES：諸経費ラベルの文言変更 → **2026/09/29実装済み**（「諸経費（バーコードシール代など）」。PR #58）
- EVENTS：編集・削除ボタンの配置変更 → **2026/09/29実装済み**（「操作」列を表の右端に固定〔sticky〕。PR #57。その後、全ページの表に統一＝[decisions/46](./46-pin-action-column-to-right-edge-in-all-tables.md)）
- IDEAS：見出し・説明文の変更 → **2026/09/29実装済み**（PR #58）
- 用語：「在庫管理アプリ」→「**在庫チェックアプリ**」（ダッシュボードのナビの外部リンク名も含む） → **2026/09/29実装済み**（PR #57）

## 未決事項（クライアントまたは実装時に要確認）

- ジャンルの具体的な名前・数、1商品に1ジャンルか → 1商品に1ジャンルに決定。名前・数は作家がアプリ上で自由に登録できるようにしたため、事前に決める必要はなくなった（[decisions/43](./43-item-genres-and-genre-tile-layout.md)）
- 在庫チェックアプリの「ざっくり残量」の段階数・文言（仮：たくさんある／少ない／ない）
- イベントの編集・削除ボタンの具体的な配置 → 「操作」列を表の右端に固定する形に決定・実装済み（PR #57、[decisions/46](./46-pin-action-column-to-right-edge-in-all-tables.md)）
- 在庫チェックアプリのメモに添付する画像の保存先（ダッシュボードのGoogle Drive方式の流用が候補）
- 廃止予定の機能のデータ（スプレッドシートの`ShopVisitMemos`・`Materials`・`ItemRecipes`シート）を削除するか、残して参照しないだけにするか（いずれも廃止時点では残している。`Materials`・`ItemRecipes`は作り直し前の在庫アプリが参照しているため、在庫チェックアプリへの作り直し後に判断）
- ショートカットアイコンのデザイン（画像素材の用意）

## 関連

- 在庫チェックアプリ側：handmade-inventoryリポジトリ `docs/decisions/17-rescope-to-stock-check-app.md`
- [decisions/27](./27-inventory-management-app-terminology-and-priority-shift.md)（「在庫管理アプリ」の用語統一。今回「在庫チェックアプリ」に再改称）
