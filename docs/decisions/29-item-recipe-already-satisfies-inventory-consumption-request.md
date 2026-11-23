# 29. 商品レシピ（消費材料マスタ）の依頼は、既存ItemRecipeで充足済みと判断

> **2026/09/29追記**：ItemRecipeは[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)でダッシュボードから廃止した。`ItemRecipes`シートは、作り直し前の在庫アプリが参照しているため当面残している。本ファイルは経緯の記録として残している。

## 背景

姉妹リポジトリ「handmade-inventory」（在庫管理アプリ）で「作った」記録画面を実装中、材料在庫が「買った（＋）／返す（－）／捨てる（－）」の3アクションしかなく、「商品を作る時に材料を消費する」操作が定義されていないという課題が見つかった。これを解決するには「商品1個あたり、どの材料を何個使うか」というレシピ（BOM）情報が必要で、handmade-inventory側から本リポジトリに向けて、新しいマスタデータ「商品レシピ（ItemRecipe）」を新設してほしいという依頼が届いた（2026/08/09）。

依頼の要点：
- Item 1件 : Material 0〜複数件のレシピ行を登録・編集・削除できる画面
- Item.id / Material.idを外部キーとして参照
- quantityPerUnit（1個あたりの使用量）は小数を許容
- レシピ行が0件のItemを許容
- 変更履歴・バージョン管理は不要（常に最新のレシピを使う）
- 完了後、シート名・列構成・サービスアカウントの閲覧権限をhandmade-inventory側に共有すること

## 調査結果：ItemRecipeは既に実装済みだった

依頼内容を確認する過程で、上記の要件は[decisions/07](./07-item-recipe-and-material-cost-calculation.md)（2026/08/05実装）で作った`ItemRecipe`が、原価計算部分の廃止（[decisions/11](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)）後も参照リンクとして生き残っており、ほぼそのまま満たしていることが判明した。新しいマスタや列の追加は不要と判断した。

対応関係は以下の通り：

| 依頼内容 | 既存ItemRecipeでの充足状況 |
|---|---|
| Item 1 : Material 0〜多のレシピ行 | 満たす（`listItemRecipesByItemId`で0件も正常系） |
| Item.id / Material.idを外部キー参照 | 満たす（`itemId` / `materialId`列） |
| quantityPerUnit（小数許容） | 満たす（`requiredQuantity`列。同じ意味。入力欄は`type=number, step="any"`で小数入力可、`Number()`変換のみでDB側にも整数制約なし） |
| 登録・編集・削除できる画面 | 満たす（`/items`の商品編集画面に埋め込みのミニテーブル。行の追加・材料選択・数量入力・削除が可能） |
| 変更履歴・バージョン管理は不要 | 満たす（保存時に該当Itemの行を全削除→再登録する「洗い替え」方式。常に最新状態のみ保持） |
| レシピ行自体のid | 未実装（依頼文でも「程度で十分」という位置づけの任意要件。洗い替え方式のため行単位の安定idは保持していないが、handmade-inventory側は読み取り専用で`itemId`/`materialId`の組しか必要としないため実害なし） |

結論：**新規のスキーマ変更・画面実装は行わない**。既存の`ItemRecipe`（`lib/data/item-recipes-repository.ts`）をそのままhandmade-inventory側の消費材料計算の参照元として使ってもらう。

## handmade-inventory側に共有する情報

- **シートのタブ名**：`ItemRecipes`（作成済み。テスト用スプレッドシートに実在）
- **列の並び順**：`A:itemId  B:materialId  C:requiredQuantity`（読み取り範囲は`ItemRecipes!A2:C`、1行目はヘッダー）
  - 依頼文の例にあった`quantityPerUnit`という列名ではなく`requiredQuantity`だが、意味は同一（商品1個あたりの必要数量）
  - `id`列・`memo`列は持たない（依頼文でも必須要件ではなかったため見送り）
- **サービスアカウントの閲覧権限**：追加の共有作業は不要。`ItemRecipes`はItems/Materialsと同じ1つのスプレッドシート内のタブであり、handmade-inventory側の新サービスアカウントは既にこのスプレッドシート全体をファイル単位でViewer共有済み（handmade-inventoryリポジトリ[decisions/02](https://github.com/matuiti/handmade-inventory-showcase/blob/main/docs/decisions/02-two-spreadsheets-one-service-account.md)参照。共有はタブ単位ではなくファイル単位のため、既存タブへの共有がそのまま新タブにも及ぶ）
- **空レシピの扱い**：`listItemRecipesByItemId(itemId)`は該当行が無ければ空配列を返す。handmade-inventory側が想定している「レシピが空なら消費材料欄も空で表示」という前提通りに動く
- **小数の扱い**：`requiredQuantity`はNumber型で整数制約なし。登録フォームの数量入力も`step="any"`のため、例えば「糸0.5m」のような小数値をそのまま登録・取得できる

## 影響・今回やらないこと

- 本リポジトリ側のコード変更は無し（ドキュメント更新のみ）
- handmade-inventory側の`item-recipes-repository.ts`新設・「作った」記録画面でのレシピ自動計算実装は、handmade-inventory側の担当（同リポジトリ`docs/decisions/05`相当として記録される想定）

## 関連

- [decisions/07](./07-item-recipe-and-material-cost-calculation.md)（ItemRecipeの元の設計。原価計算部分のみ[decisions/11](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)で廃止、参照リンクとしては存続）
- [decisions/27](./27-inventory-management-app-terminology-and-priority-shift.md) / [decisions/28](./28-inventory-app-item-material-recording-design.md)（在庫管理アプリとの役割分担・記録設計）
- [データの型：（廃止済み）Material / ItemRecipe](../04-data-model.md#廃止済みmaterial--itemrecipe)
- [目次に戻る](../README.md)
