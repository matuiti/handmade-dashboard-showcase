# 22. 来店メモの月別絞り込み・個別編集/削除

> **2026/09/29追記**：来店メモ機能は[decisions/41](./41-client-meeting-2026-09-spec-change.md)により廃止し、コードから削除済み。本ファイルは経緯の記録として残している。

## 背景

来店メモ（`ShopVisitMemo`。旧称：補充メモ、[decisions/21](./21-shop-visit-memo-renamed-to-visit-notes.md)参照）は、これまで新規登録と全件の履歴表示のみで、更新・削除機能を持っていなかった。件数が今後どんどん増えていく前提の機能のため、①月ごとの絞り込み表示、②メモ単体の編集・削除、の2点を追加してほしいという要望があった。

## 決定・実装内容

- `lib/data/shop-visit-memos-repository.ts`に`updateShopVisitMemo`・`deleteShopVisitMemo`を追加（他マスタと同じ全項目差し替え・全件洗い替え方式）。`src/app/api/shop-visit-memos/[id]/route.ts`（PUT・DELETE）を新設
- `ShopMemoPanel`（`src/app/shops/page.tsx`）に以下を追加
  - 「これまでのメモ」見出し横に対象月のプルダウン（`すべての月`＋メモの`visitedAt`から抽出した月一覧）を設置。SALESページの対象月フィルタ（[02-screens/shops-sales.md](../02-screens/shops-sales.md)）と同じUIパターン
  - 各メモ行に「編集」「削除」ボタンを追加（管理者限定、他マスタと同様）。「編集」を押すと同じフォームが編集モードに切り替わり（見出しに「メモを編集中」と表示）、保存すると`PUT`で更新。「削除」は確認ダイアログの上で`DELETE`
- Sale等と同様、削除に参照整合性チェックは不要（他のマスタから参照されない独立データのため）

## 動作確認

- `tsc --noEmit`・`eslint`とも通過確認済み
- Playwright（開発用ログインバイパス経由）で実機確認：異なる月のメモを2件登録→月プルダウンの選択肢が正しく生成される→月で絞り込むと該当月のメモだけが表示される→メモの編集が保存され一覧に反映される→削除が実際にスプレッドシートから消えることを確認。コンソールエラーなし。確認用に作成したテストデータはAPI経由で削除しクリーンアップ済み

## 関連
- [SHOPS & SALES](../02-screens/shops-sales.md)
- [データの型について：ShopVisitMemo](../04-data-model.md#shopvisitmemo実装済み)
- [decisions/21](./21-shop-visit-memo-renamed-to-visit-notes.md)（「来店メモ」への改称）
