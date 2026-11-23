# 用語集

## 販売手数料（旧: 委託手数料）

店舗（委託先）に販売を委託する際に引かれる手数料。店舗ごとの料率は`Shop.commissionRate`で管理し、Sale側では保存せず必要な時に都度参照する（経緯は[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)参照）。

## 販売価格（旧: 売値）

商品（Item）の販売価格。`Item.price`で管理する。

## 在庫チェックアプリ（旧: 在庫管理アプリ・棚卸しチェッカー・棚卸しアプリ）

姉妹リポジトリ「handmade-inventory」のアプリの現在の呼び名（2026/09/29改称、[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)）。目的を「各店舗にちゃんと商品があるかの確認」に絞り、店・アイテム（ジャンル別タイルから選択）・ざっくり残量・メモ（画像添付可）を1画面で記録するだけのアプリに縮小した。在庫数の計算や材料の管理は行わない。詳細はhandmade-inventory側の`docs/decisions/17-rescope-to-stock-check-app.md`参照。

## 仕入れ先（ページ名）

旧「材料」ページ（MATERIALS）の新しいページ名・ナビ表示名（2026/09/29実装。URLは`/suppliers`で、旧URL`/materials`は転送される）。仕入れ先のリンク・メモと「自由メモ」（旧：その他の仕入れメモ）だけを扱う。材料マスタは廃止済み（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/42](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）。画面上の表記は「仕入れ先」に統一し、データ型・コード上の名前は`Supplier`のまま。

## ジャンル

商品（Item）の分類（2026/09/29実装）。作家が商品ページの「ジャンルを管理」から自由に登録でき、名前とタイルの背景画像を持つ（`Genres`シート）。商品は1つのジャンルに属し（`Items`シートF列の`genreId`）、未設定の商品は「未分類」として扱う。商品ページのトップはジャンルのタイル表示で、在庫チェックアプリでも記録画面のアイテム選択タイルをジャンル別に分けるために使う（[decisions/43](./decisions/43-item-genres-and-genre-tile-layout.md)）。

## （旧仕様・廃止予定）在庫管理アプリ（旧: 棚卸しチェッカー・棚卸しアプリ）

> 2026/09/29、「在庫チェックアプリ」に改称・大幅縮小された。以下は旧仕様としての記述。

自宅・各店舗の在庫を、制作・納品・棚卸のログから管理する、将来の個別アプリの呼び名。今のダッシュボードとは別アプリとして分離開発する想定（在庫アプリの構想メモ（公開版には含めていない））。用語統一の経緯は[decisions/27](./decisions/27-inventory-management-app-terminology-and-priority-shift.md)（2026/08/09）。

## （旧仕様・廃止予定）棚卸し

> 2026/09/29、在庫チェックアプリへの縮小により、個数を数える「棚卸し」は行わず「ざっくり残量」の記録に置き換わる予定（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)）。

店舗に置いてある在庫の実数を、実際に確認すること。在庫管理アプリの中で、来店時に行う行為を指す言葉（アプリ全体の呼び名ではない）。理論上の在庫数（`ShopStatusLog.allocatedQuantity`）と、実際に数えた在庫数（`ShopStatusLog.actualQuantity`）にズレが出ることがあるため、この記録を残す。2026/08/09の設計討議で、独立した記録アクションにはせず「持ち帰る」記録に「確認した数」という任意項目を足す形に具体化した（在庫アプリの構想メモ（公開版には含めていない）で検討）。

## （旧仕様・廃止予定）確認した数

在庫管理アプリで、店舗を訪問した際に実際に数えた在庫数を記録する項目名（旧候補：実測残数・実数・確認数・実残数・現物数）。「持ち帰る」記録の中の任意項目として持たせる。入力すれば理論値をその数で補正し、空欄なら補正せず持ち帰り数を引くだけの処理になる。詳細は在庫アプリの構想メモ（公開版には含めていない）で検討した。

## （廃止）ザックリ入力・しっかり入力

2026/08/07以前は、売上入力を「商品・日付が特定できるか」で2モードに分けていた（`Sale.itemId`・`Sale.soldAt`の有無で区別）。作家ヒアリングを受け、単一の入力方法に統一したため、この区別自体を廃止した。当時の検討経緯は[decisions/04](./decisions/04-why-two-sale-input-modes.md)・[decisions/11](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)を参照。

## 関連

- [SHOPS & SALES](./02-screens/shops-sales.md)
- [データの型について](./04-data-model.md)
- [目次に戻る](./README.md)
