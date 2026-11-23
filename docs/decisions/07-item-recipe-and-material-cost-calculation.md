---
status: 廃止（原価計算は2026/08/07にdecisions/11で、ItemRecipe自体は2026/09/29にdecisions/42で廃止）
---

> **2026/09/29追記**：ItemRecipe（商品⇔材料の紐付け）と材料マスタも[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)で廃止し、コードから削除した。本ファイルは経緯の記録として残している。

> **note（2026/08/07）**
> 作家ヒアリングを受け、原価の自動計算（`materialCost`/`totalCost`/`grossProfit`、Materialの`purchasePrice`/`stockQuantity`/`unit`）は廃止することにした。ItemRecipe自体（商品⇔材料の紐付け）は、原価計算はしない参照リンクとして残す。経緯は[decisions/11](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)を参照。以下は当時の検討記録として残す。

# ItemRecipe（商品⇔材料の紐付け）と原価自動計算をどう実装するか

## 背景

材料・仕入先（Material／Supplier）の台帳が完成し、次はItem本体（フル版）とItemRecipe（[データの型：ItemRecipe](../04-data-model.md#itemrecipe未実装)）の実装が視野に入った。着手前に、作家本人へのヒアリング形式で仕様の曖昧な点を詰めた。

## 検討した論点と決定

### 1. 原価計算の精度

厳密な実原価（ロット単位の仕入差まで反映）ではなく、**大まかな目安**でよいとの回答を得た。この前提が以降の判断すべての基準になる。

### 2. 作業費（laborCost）の扱い

工程ごとの所要時間×時給のような自動計算は将来的な希望としてはあるが、**当面は手入力のまま**でよい。今回は自動化しない。

### 3. 仕入単価の変動（ロット差・値上げ値下げ）への対応

仕入単価は仕入れ時期・ロット・仕入先都合で変動しうる。これに対して以下を決定した。

- **ロット単位の履歴管理（先入先出法・移動平均法など）は行わない**。精度は目安でよいという方針（論点1）と、作業日誌（`docs/CONTEXT.md`。公開版には含めていない）で明示していた「棚卸し・在庫管理は個別アプリに分離する」という切り分け方針に反するため。この判断は暫定ではなく確定とし、将来の積み残しとしても明記しない。
- **Material.purchasePriceは常に「現在の1つの値」として扱い、materialCostは表示のたびに現在の値で計算し直す**（保存時にキャッシュしない）。単価が変わったら、次に表示された時から自動的に新しい原価が反映される。

### 4. 仕入単価の更新手段

「スプレッドシートのセルを直接編集してもらう」という運用は、クライアントにとって負担が大きいため避けたいとの要望があった。そのため、**Materialsマスタに更新（編集）機能を追加する**。

- 対象は全項目（name / supplierId / purchasePrice / stockQuantity / unit）とする。理由は「誤字修正のため」ではなく、「purchasePriceの編集フォームをどのみち作る以上、項目を絞る方が実装コストが高くつく」という消極的な理由による。
- これはShop・Supplier・Sale・現行Itemsで維持している「一覧・登録のみ」の方針（[decisions/06](./06-minimal-item-list-for-sales.md)、作業日誌）を覆すものではない。あちらは「編集が必要になる具体的な事象がまだ起きていない」ため据え置き。Materialsだけ話が別なのは、「仕入単価は放っておいても確実に変わる」という強い実務上の理由があるため。

### 5. 粗利（grossProfit）と利益（netProfit）の区別

Itemマスタ上ではこの2つを区別する必要はないとの回答。委託手数料などの控除はSale側（実売上）ですでに計算済みであり、Item側（静的なマスタ）で二重に定義する意味がないため、**フィールドは`grossProfit`（= price - totalCost）1つに統一し、`netProfit`は廃止する**。

### 6. 今回実装するItemのスコープ

`category` / `tags` / `workflow`（制作工程）は、Saleのしっかり入力における原価自動計算には不要なため、**今回は見送る**（Materialsでカテゴリ項目を見送ったのと同じ考え方）。今回実装するのは原価計算まわりのみ。

```typescript
type Item = {
  id: string;
  name: string;
  price: number;        // 売値
  materialCost: number; // 自動計算（保存しない。表示の都度、ItemRecipe×Materials.purchasePriceから計算）
  laborCost: number;    // 手入力
  totalCost: number;    // materialCost + laborCost（都度計算）
  grossProfit: number;  // price - totalCost（都度計算）
  memo: string;
}

type ItemRecipe = {
  itemId: string;
  materialId: string;
  requiredQuantity: number; // 必要な数量（Material.unitと同じ単位で入力する前提。単位変換は行わない）
}
```

### 7. レシピ入力のUI

Item編集画面とは別画面にはせず、**Item編集画面の中に「材料を選択＋必要数量を入力」する行を複数追加できるミニテーブルを埋め込む**形とする。保存時は、そのItemに紐づく既存のItemRecipe行を洗い替え（削除→再登録）する想定。

### 8. 既存Itemsシート（`id/name/price/cost`）からの移行

`cost`列は廃止する。移行直後はどのItemもItemRecipe未登録（materialCost = 0）になるため、**旧`cost`の値をそのまま`laborCost`の初期値として引き継ぐ**。これにより移行直後にtotalCostが0円になることを避ける。

## 影響・トレードオフ

- メリット：ロット単位の履歴管理という大きな機能を作らずに済み、「目安が分かればいい」という要望に対してスコープを最小限に保てる。仕入単価の変動にも自動追従する。
- デメリット：「過去のある時点で実際にいくらの原価だったか」という履歴は残らない。将来この精度が必要になった場合は、購入履歴テーブル・原価計算方式（FIFO／移動平均等）の選定を伴う別の大きな機能として、あらためて検討し直す必要がある（今回は積み残しにも明記しない、という判断）。
- Materialsだけ更新機能を先行して持つことになり、他マスタ（Shop／Supplier）とスコープの一貫性がやや崩れるが、理由（仕入単価の変動という具体的な必要性）が明確なため許容する。

## 関連

- [データの型：Item / ItemRecipe / Material](../04-data-model.md)
- [ITEMS](../02-screens/items.md) / [MATERIALS](../02-screens/suppliers.md)
- [なぜ商品マスタ本実装より先に、最小限のItem一覧を持たせたのか](./06-minimal-item-list-for-sales.md)
- [なぜTOP表示の調整を後回しにしたのか](./05-why-defer-top-display-adjustment.md)
- [目次に戻る](../README.md)
