---
status: 決定・実装済み（2026/08/11）
---

# 32. 「その他の仕入れメモ」の追加（仕入先マスタとは別の、単発・少量の買い物用メモ）

> **2026/09/29追記**：「その他の仕入れメモ」は存続。置き場所の`/materials`ページは「仕入れ先」ページ（`/suppliers`）に改称・縮小した（[decisions/42](./42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）。

## 背景

[decisions/31](./31-artist-feedback-2026-08-11-number-input-ab-shop-invoice-material-clarity.md)の③材料マスタの分かりやすさ対応（ヒント文言・材料選択画面からのリンク追加）を作家に説明したところ、ユーザー（開発者）から追加の気づきがあった。

③のFBの背景として、そもそも「仕入先」という言葉自体に「継続して取引する相手」というイメージが強く、単発・少量の買い物を仕入先として登録しにくいのではないか、という推測。仕入先一覧に正式な取引先として登録するほどではない、ちょっとした買い物を書き残せる場所が別にあるとよい、と判断した。

## 決定

`/materials`の「仕入先」セクション内、仕入先一覧テーブルの下に、**仕入先とは独立した自由文メモ欄「その他の仕入れメモ」を追加する**。ShopVisitMemo（来店メモ）と同じ「自由文の履歴を積み上げる」軽量な考え方を踏襲し、特定の仕入先・材料には紐付けない。

- 新規データ型`PurchaseMemo`（`id` / `note` / `createdAt`）。`createdAt`は登録時にサーバー側で自動設定し、ユーザーは編集できない（ShopVisitMemoの`visitedAt`と異なり、日付入力の手間をかけさせない設計）
- スプレッドシート`PurchaseMemos`シート（列: `id` / `note` / `createdAt`）を新設
- `lib/data/purchase-memos-repository.ts`・`/api/purchase-memos`（GET・POST）・`/api/purchase-memos/[id]`（PUT・DELETE）を他マスタと同じパターンで実装。一覧取得はログイン済みなら誰でも可、登録・編集・削除はadmin限定
- UIは`src/app/materials/page.tsx`の`SuppliersSection`内に`PurchaseMemosPanel`として実装。仕入先一覧のすぐ下に配置し、「仕入先登録するほどでもない、100均や雑貨店などの情報をメモしておくと便利です」という説明文を添えた

## 影響・トレードオフ

- メリット：仕入先マスタに「正式な取引先」という気持ちの敷居を作らず、思いついた買い物をすぐ書き残せる。実際の買い方に近い形で材料まわりの情報を残せる
- デメリット：自由文のため検索性・構造化された分析はできない（意図的な割り切り。[decisions/11](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)の「作らないものを先回りで作らない」方針と同じ考え方）
- 将来、特定の材料・仕入先との紐付けが必要になった場合は、その時点で構造化を検討する

## 関連

- [decisions/31：作家フィードバック3件（数値入力・A/B店舗・材料の分かりやすさ）](./31-artist-feedback-2026-08-11-number-input-ab-shop-invoice-material-clarity.md)
- [MATERIALS](../02-screens/suppliers.md)
- [目次に戻る](../README.md)
