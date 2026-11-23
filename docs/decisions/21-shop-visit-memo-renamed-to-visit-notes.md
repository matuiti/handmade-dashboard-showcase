# 21. 「補充メモ」→「来店メモ」への改称・用途の明確化

> **2026/09/29追記**：来店メモ機能は[decisions/41](./41-client-meeting-2026-09-spec-change.md)により廃止し、コードから削除済み。本ファイルは経緯の記録として残している。

## 背景

店舗ページの「補充メモ」機能（`ShopVisitMemo`）は、当初「次回、何を補充すべきか」を記録する用途として実装した（[04-data-model.md](../04-data-model.md#shopvisitmemo実装済み)参照）。作家から、この機能は補充メモとしてだけでなく、来店時に気づいたこと全般（ディスプレイの変化、店舗の様子など）を書き留める場としても使いたいという要望が出た。

## 決定・実装内容

- UI表示ラベルを「補充メモ」→「来店メモ」に変更した（一覧表の列見出し、パネルの見出し・説明文、`ShopMemoPanel`のプレースホルダー例文を更新）
- 用途を「次回補充したいものに限らず、来店時に気づいたこと全般を自由にメモできるスペース」として明確化した。データ構造（`ShopVisitMemo`：`id`/`shopId`/`visitedAt`/`note`/`createdBy`）・API・フィールド名（`note`等）は変更なし。あくまで表示文言と説明の変更にとどめている
- 「補充メモ」の機能名を使っていたコード内コメント（`lib/data/shop-visit-memos-repository.ts`・`src/app/shops/page.tsx`）も、新しい用途に合わせて更新した

## 関連
- [SHOPS & SALES](../02-screens/shops-sales.md)
- [データの型について：ShopVisitMemo](../04-data-model.md#shopvisitmemo実装済み)
- 実装コード：`lib/data/shop-visit-memos-repository.ts` / `src/app/api/shop-visit-memos/route.ts` / `src/app/shops/page.tsx`
