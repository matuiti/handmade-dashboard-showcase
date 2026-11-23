# ハンドメイド作家向け作戦会議ダッシュボード

このディレクトリは、アプリの設計に関するドキュメントをまとめたものです。まずここから辿ってください。

> **公開版について**
> 開発時は、作業日誌（`CONTEXT.md`）で現状のフェーズ・直近の決定・今の悩みを引き継いでいました。作業日誌と在庫アプリの構想メモ（`future/`）は、公開版には含めていません。

## 📌 基本情報
- [背景と目的](./00-background.md)
- [権限設計](./01-login.md)
- [技術スタック](./03-tech-stack.md)
- [データの型について](./04-data-model.md)
- [用語集](./glossary.md)
- [セットアップ・デプロイ手順](./setup-and-deploy.md)
- [デザインの方向性（かわいらしく、明るい）](./design-direction.md)

> **2026/09/29 仕様変更（ダッシュボード側は実装済み。在庫チェックアプリの作り直し・ショートカットアイコンは未着手）**
> クライアント打ち合わせを受け、各画面の縮小・改称（材料→仕入れ先、来店メモ・商品の使用材料・材料マスタの廃止、商品へのジャンル追加など）、姉妹アプリの「在庫チェックアプリ」への改称・縮小、両アプリへのスマホ用ショートカットアイコン追加を決定した。詳細は[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)。廃止予定の記述は各ドキュメントで「旧仕様（廃止予定）」として区別している。

## 🖥️ 画面ごとの仕様（優先度の高い4画面）
- [① TOP - 作戦会議ダッシュボード](./02-screens/top.md)
- [② ITEMS - 商品管理](./02-screens/items.md)
- [③ SHOPS & SALES - 店舗・売上管理](./02-screens/shops-sales.md)
- [④ 仕入れ先（旧：MATERIALS - 材料・仕入れ管理）](./02-screens/suppliers.md)

## 🕓 優先度が低い画面・機能（後回し候補）
- [⑤ TASKS - 制作・タスク管理](./02-screens/tasks.md)（2026/08/12実装済み。[decisions/37](./decisions/37-task-implementation-and-owner-based-permission.md)参照）
- [⑥ イベント管理・カレンダー](./02-screens/events.md)（2026/08/12実装済み。[decisions/34](./decisions/34-event-management-feature-design.md)・[35](./decisions/35-event-management-review-refinements.md)参照）
- [アイデア管理](./02-screens/ideas.md)（2026/08/13実装済み。[decisions/36](./decisions/36-tasks-and-idea-design-line-group-aware.md)参照）
- **【旧仕様（廃止予定）】** 在庫管理アプリの本格実装（棚卸しはその中の1アクション。在庫アプリの構想メモ（公開版には含めていない）。個別アプリとして分離開発予定）
  - → 2026/09/29、姉妹リポジトリ「handmade-inventory」で**在庫チェックアプリ**（各店舗にちゃんと商品があるかを、ざっくり残量で記録する）に改称・縮小する方針に決定（[decisions/41](./decisions/41-client-meeting-2026-09-spec-change.md)）

## 🤔 なぜこうしたか（決定メモ）
- [なぜDBの代わりにスプレッドシートを使うのか](./decisions/01-why-google-sheets.md)
- [なぜTOPを見るだけの画面にしたのか](./decisions/02-why-top-view-only.md)
- [なぜ今はDB・API・アプリを物理的に分離しないのか](./decisions/03-why-not-separate-api-yet.md)
- [なぜ売上入力を2モードのまま維持するのか](./decisions/04-why-two-sale-input-modes.md)
- [なぜTOP表示の調整を後回しにしたのか](./decisions/05-why-defer-top-display-adjustment.md)
- [作家ヒアリングを受けて、原価管理を諦めシンプルな入力・表示に寄せる](./decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)
- [「見る」系ボタンはトグル開閉にする（アプリ全体で使う規約）](./decisions/12-toggle-open-close-detail-panels.md)
- [Saleに更新機能を追加する（1店舗・1対象月＝1件の原則を守るため）](./decisions/13-sale-update-for-shop-month-uniqueness.md)
- [本番運用後、管理者（作家本人）にスプレッドシートを直接触らせない設計にする](./decisions/14-production-admin-should-not-need-spreadsheet-access.md)
- [在庫管理アプリへの用語統一と優先度シフト](./decisions/27-inventory-management-app-terminology-and-priority-shift.md)
- [在庫管理アプリ：商品・材料の記録内容と「棚卸し」の統合方針](./decisions/28-inventory-app-item-material-recording-design.md)
- [イベント管理機能の設計](./decisions/34-event-management-feature-design.md)
- [クライアント打ち合わせ（2026/09）を受けた大幅な仕様変更](./decisions/41-client-meeting-2026-09-spec-change.md)
- [「材料」ページを「仕入れ先」に改称・縮小し、材料マスタとItemRecipeを廃止](./decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)
- [商品に「ジャンル」を追加し、商品ページをジャンル別のタイル表示にする](./decisions/43-item-genres-and-genre-tile-layout.md)
- [アプリの見た目の方向性を「かわいらしく、明るい」に定める](./decisions/44-design-direction-cute-and-bright.md)
- [登録・編集フォームを開いている間は、一覧などを隠してフォームだけを出す](./decisions/45-show-only-form-while-registering-or-editing.md)
- [一覧表の編集・削除は、どのページも右端に固定した「操作」列にまとめる](./decisions/46-pin-action-column-to-right-edge-in-all-tables.md)
- [「かわいらしく、明るい」トーンをアプリ全体の色・形に反映する](./decisions/47-apply-cute-bright-theme-app-wide.md)
- [スマホのホーム画面に追加できるアイコン（仮デザイン）](./decisions/48-home-screen-shortcut-icon.md)
- [補足説明は「?」マークに収め、入力の仕方に関わる注意は見えるまま残す](./decisions/49-put-supplementary-notes-into-help-button.md)
- [編集・削除は枠付きボタンにし、操作列の影は「右に続きがあるときだけ」出す](./decisions/50-row-action-buttons-and-scroll-shadow.md)
- [一覧表の見出しは折り返さず、長文の列には最低幅を、URLはセル内で横スクロールさせる](./decisions/51-table-column-width-rules.md)
- [保存済みの長文は省略して表示し、その場で開閉できるようにする](./decisions/52-truncate-long-text-with-in-place-expand.md)
- [イベントの売上を記録してTOPの月次売上に合算し、ショップ別推移の「割合」表示をやめる](./decisions/53-event-sales-and-drop-shop-share-mode.md)
- [諸経費も差し引いて表示する・店舗A＋店舗Bの売上金額をまとめる・電卓を「売れた商品をメモに残す」道具に変える](./decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)

---

### このディレクトリの使い方
- 新しく決めごとが出てきたら、`decisions/` に連番をつけて追記していく（古いメモは消さない）。
- 型定義は将来コード側（`src/types/`）に移すのが理想。今は[データの型について](./04-data-model.md)に一時的に置いている。実装済みの型は説明＋実装ファイルへのリンクに絞ってある。
- 画面の仕様が変わったら、該当する `02-screens/` 内のファイルだけを直す。
- CLAUDE.md（リポジトリルート）から、このディレクトリの作業日誌（`CONTEXT.md`。公開版には含めていない）を読むように案内しておくこと。
