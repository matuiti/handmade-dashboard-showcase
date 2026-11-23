# ④ 仕入れ先（旧：MATERIALS - 材料・仕入れ管理）

**閲覧：全員 / 編集：管理者のみ**

仕入れ先の情報を台帳のように残しておくページ。URLは`/suppliers`（旧URL`/materials`は自動で転送される）。

> **note（2026/09/29、[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/42](../decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)参照）**
> クライアント打ち合わせを受け、ページ名（ナビ表示名も含む）を「材料」→「**仕入れ先**」に変更し、ページ内容を仕入れ先のリンクとメモだけに縮小した。材料マスタ（Material）と、商品⇔材料の紐付け（ItemRecipe）は廃止済み。画面上の表記は「仕入れ先」に統一している（コード上の名前は`Supplier`のまま）。

## 機能

- 仕入れ先の管理（一覧・登録・更新・削除）。他から参照されないため、削除は常に可能
- 「自由メモ」（旧表示名：その他の仕入れメモ。`PurchaseMemo`。仕入れ先として登録するほどではない単発・少量の買い物の自由文メモ。[decisions/32](../decisions/32-purchase-memos-for-informal-small-purchases.md)）

## 管理項目

- **仕入れ先情報**：仕入れ先名、URL（リンク）、メモ
- **自由メモ**：自由文、記録日（自動）

## 表示の補足

- 表の上に「仕入れ先一覧」見出し・件数は置かない（見出し・ボタンと「仕入れ先」の文言が続いて冗長になるため）
- 編集・削除ボタンは、ほかのページの表と同じく右端に固定した「操作」列に置く（横スクロールしても常に見える。[decisions/46](../decisions/46-pin-action-column-to-right-edge-in-all-tables.md)。以前は仕入れ先名のすぐ下に置いていた）
- URL列は、長いURLでも途中で折り返して表示する（メモ列が潰れないようにするため。[decisions/42](../decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）

## 関連

- データ型：[Supplier](../04-data-model.md#supplier実装済み) / [PurchaseMemo](../04-data-model.md#purchasememo実装済み)
- 実装コード：`lib/data/suppliers-repository.ts` / `lib/data/purchase-memos-repository.ts` / `src/app/suppliers/page.tsx`
- [decisions/32](../decisions/32-purchase-memos-for-informal-small-purchases.md) / [decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md) / [decisions/42](../decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)
- [目次に戻る](../README.md)
