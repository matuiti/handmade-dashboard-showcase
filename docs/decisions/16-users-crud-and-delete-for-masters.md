---
status: 決定・実装
---

# Usersの登録・更新画面と、各マスタの削除機能を追加する

## 背景

[decisions/14](./14-production-admin-should-not-need-spreadsheet-access.md)で、「本番運用後は管理者（＝作家本人）にスプレッドシートを直接触らせたくない」という前提を明文化し、それに矛盾する箇所として①Usersシートの登録・更新が管理者の直接編集運用であること、②Shop/Supplier/Material/Item/Saleいずれも削除機能が未実装であることの2点を「本番運用開始前のどこかで対応要否を判断する」課題として残していた。

[decisions/11](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)の大幅設計見直し（①〜⑤）が完了し、次は作家本人に新しいSHOPS/SALES/ITEMS/MATERIALS画面を実際に触ってもらうタイミングを迎えた。ここで、フェーズ9で固まったばかりのデータモデルの上に積み増しできるうちに、上記2点も一緒に消化してしまう方が、作家のレビューサイクルを1回で済ませられる（先に①だけ触ってもらうと、FBを受けての再修正→この2点の実装→また触ってもらう、と2往復になりやすい）と判断し、着手した。

## 決定

- Usersシート（ユーザーマスタ）の登録・更新・削除を、他マスタと同じくアプリ内のGUI（`/users`）から行えるようにする。管理者がスプレッドシートを直接開く必要をなくす（[decisions/08](./08-auth-js-v5-beta-and-manual-user-management.md)の「管理者が直接編集する運用」はこれで実質的に不要になる）
- Shop / Supplier / Material / Item / Saleの5マスタすべてに削除機能を追加する

### 削除の実装方式：物理行削除ではなく「全件洗い替え」

Google Sheets APIで特定の行だけを物理的に削除する（`batchUpdate`のdeleteDimension）にはシート内部の数値`sheetId`の解決や行番号のズレ管理が必要で複雑になる。`lib/data/item-recipes-repository.ts`（現在は削除済み）の`replaceItemRecipesForItem`が既に採用している「対象データ範囲を`clearRange`で全消去→残す行だけ`setRange`で書き直す」という洗い替え方式を、削除機能にもそのまま流用する。行の一覧を読む→削除対象を除外→全体を書き直す、という単純な処理で済み、他リポジトリのコードスタイルとも揃う。

### 参照整合性：ブロックするか道連れ削除するか

安易にどのマスタも無条件で削除できるようにすると、他のデータから参照されているレコードを消してしまい、参照先が虫食い状態になる（例：Sale.shopIdが存在しない店舗を指す）リスクがある。そこで以下のルールにした。

- **他マスタから独立して参照されている場合は削除をブロックする**（先に参照元を編集・削除してもらう）
  - Shop ← Sale（`shopId`）
  - Supplier ← Material（`supplierId`）
  - Material ← ItemRecipe（`materialId`）
- **ItemRecipeはItemの子データとして道連れ削除する**（ブロックしない）：Item編集画面では保存のたびにItemRecipeを洗い替えする設計（[decisions/07](./07-item-recipe-and-material-cost-calculation.md)）になっており、ItemRecipeは実質「Itemに従属するデータ」。Item削除時にItemRecipeだけ残っても意味がないため、Item削除時はその商品のItemRecipeも一緒に削除する
- Saleは他のどのマスタからも参照されないため、常に削除可能

### Usersの安全策：自分自身の削除・降格を禁止する

Users管理画面へは管理者（＝作家本人が主）しか入れない。もし自分自身を削除、または自分の役割をadmin以外に変更してしまうと、二度とこの画面から管理者権限を持つユーザーを操作できなくなり（GUIで完結させたいはずが）結局スプレッドシートを直接編集するしかなくなる。この本末転倒を避けるため、サーバー側で「自分自身の削除」「自分自身をadmin以外に変更すること」を拒否する。

### Users一覧・登録・更新は管理者限定（member含め非公開）

他マスタ（Shop/Sale/Material/Item/Supplier）は一覧の**閲覧**はmemberにも許可している（[権限設計](../01-login.md)の「詳細閲覧 ◯」）が、Usersは他メンバーのメールアドレス・役割という個人情報を含むため、一覧取得（GET）も含めて管理者限定にする。

## 影響・トレードオフ

- メリット：本番運用後、共同制作者の増減・登録ミスの訂正が、作家本人がスプレッドシートの構造を意識せずアプリのGUIだけで完結する。decisions/14で挙げた2つの矛盾箇所が解消する
- デメリット：削除の参照整合性チェックのため、各リポジトリが他リポジトリを横断的に読みにいく依存が増える（例：`shops-repository.ts`が`sales-repository.ts`を参照）。既存の`items-repository.ts`が`item-recipes-repository.ts`を参照する形と同じ考え方だが、依存の向きが増える点は留意する

## 関連

- [decisions/14：本番運用後、管理者にスプレッドシートを直接触らせない（この課題の発端）](./14-production-admin-should-not-need-spreadsheet-access.md)
- [decisions/08：Usersシートの手動運用（今回で実質的に不要になる）](./08-auth-js-v5-beta-and-manual-user-management.md)
- [decisions/11：フェーズ9の大幅設計見直し（この作業の直前に完了）](./11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)
- [権限設計](../01-login.md) / [データの型について](../04-data-model.md)
- [目次に戻る](../README.md)
