# ③ SHOPS & SALES - 店舗・売上管理

**閲覧：全員 / 編集：管理者のみ**

委託先やネットショップの情報管理と、日々の売上実績を直接入力するページ。

> **note（2026/08/07更新、[decisions/11](../decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)参照）**
> 作家ヒアリングを受けた見直しのうち、SHOPS拡張（`depositCycle`追加・一覧表整理）・SALES刷新（単一入力モード化、Item参照の廃止、`otherExpenses`追加）とも実装済み。「商品特定あり（しっかり入力）」「商品特定なし（ザックリ月次入力）」の2モード切り替え（[なぜ売上入力を2モードのまま維持するのか](../decisions/04-why-two-sale-input-modes.md)）は廃止し、単一の入力方法に統一した。
>
> **note（2026/08/17更新、[decisions/40](../decisions/40-sales-amount-shows-net-of-commission.md)参照）**
> 作家から「売上登録した際、手数料は自動的に引かれた金額が表示されるのか」という質問を受けて仕様を見直した。入力する「売上金額」は引き続き手数料天引き前の金額だが、一覧・TOPで表示する「売上金額」は店舗の販売手数料率で自動計算した手取り額（天引き後）に統一。金額の下に「¥50,000 − 手数料20%」という内訳キャプションを添えるのみで、手数料額・手取り額を独立した列としては追加していない。
>
> **note（2026/09/29、[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)参照・実装済み）**
> クライアント打ち合わせを受け、以下を変更した：①SHOPSの**来店メモは廃止済み**（2026/09/29、コードから削除。スプレッドシートの`ShopVisitMemos`シートは残して参照しないだけにしている）、②SALESの「商品から計算する」電卓のうち**メモへの内訳自動追記を廃止済み**（2026/09/29。電卓自体と個数・売上金額への転記は残す。反映ボタンの文言も「個数・売上金額に反映させる」に変更）、③SALESの**諸経費ラベルを「諸経費（バーコードシール代など）」に変更済み**（2026/09/29）。

> **note（2026/10/01、[decisions/53](../decisions/53-event-sales-and-drop-shop-share-mode.md)参照・実装済み）**
> イベントの売上はSaleではなくイベント（Event）側に記録する方針に決定。売上ページの売上履歴には引き続き店舗の売上だけを出し、ページ見出しの「?」で「イベントでの売上は、イベントページの各イベントの『編集』から記録します」と案内している。「商品から計算する」電卓はイベントのフォームと共用するため`src/components/sales/salesCalculator.tsx`に切り出した。

## 機能
- 店舗情報の管理、売上データの直接入力、販売履歴の閲覧

## 管理項目（SHOPS）※実装済み
- **基本情報**：店舗名/プラットフォーム名、住所、担当者情報（一覧表からは奥にしまい、「詳細情報」リンク先で確認）
- **契約情報**：販売手数料（％）、締め日、**振込日**（例:「翌月末」）、取引期間（開始日〜終了日。継続中は終了日を空欄のまま登録）、年会費
- **店舗メモ**：店の特徴などの自由記述（詳細情報パネル側で確認）
- **前回訪問日**：日付入力。一覧表の列として表示し、登録・編集フォームからも更新できる（2026/08/08追加、[decisions/20](../decisions/20-shop-full-edit-and-last-visited-column.md)で一覧表列へ移設・改称）
- 一覧・新規登録・更新（全項目editable）・削除まで実装済み。編集は他マスタ（Supplier等）と同じ「一覧表の『編集』ボタン→登録フォームを編集モードで開く」方式（[decisions/20](../decisions/20-shop-full-edit-and-last-visited-column.md)）
- 一覧表は店舗名・販売手数料・締め日・振込日・**前回訪問日**・詳細情報リンク・編集/削除の構成（2026/08/08、[decisions/19](../decisions/19-artist-meeting-2026-08-08-field-adjustments.md)・[decisions/20](../decisions/20-shop-full-edit-and-last-visited-column.md)。2026/09/29に来店メモリンクを削除、[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)）
- 詳細情報パネルは「お店情報」（住所・電話番号・年会費・振込日・取引期間・店舗メモ）と「担当者情報」（担当者名・電話番号・メモ）の2ブロックに分け、背景色を変えて見分けやすくしている（2026/08/08）。編集機能は持たない読み取り専用パネル
- **売上金額のまとめ先**（2026/10/01追加、[decisions/54](../decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）：明細が他の店舗とまとまっている店舗（店舗B）で、まとめ先（店舗A）をプルダウンで選ぶ。候補は自分自身と、それ自体が他にまとめられている店舗を除いた店舗。他の店舗のまとめ先になっている店舗では選べない（無効表示）。詳細情報パネルの「お店情報」に「売上のまとめ先：〇〇にまとめて入力」と出す
- 取引終了済み（取引終了日が今日以前）の店舗は、一覧表でグレーアウト＋「終了」バッジ表示にして一目で分かるようにしている（2026/08/07、実機フィードバックを受けて追加）

## 管理項目（SALES - 直接入力エリア）※実装済み（2026/08/07、[decisions/11](../decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)対応後）

- **場所**：販売したSHOPS（セレクトボックス選択）
- **日時**：対象月（月選択）
- **数量・金額**：個数（月。該当月・該当店の合計）、売上金額（入力は手数料天引き前。詳細は下記参照）、諸経費（ラベル：「諸経費（円）」＋「?」で「バーコードシール代など」。2026/09/29に「ラベル台紙代など」→「諸経費（バーコードシール代など）」に変更〔[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)〕、2026/10/01に補足を「?」へ移した〔[decisions/49](../decisions/49-put-supplementary-notes-into-help-button.md)〕。表見出しも同じ）
- **入力補助（電卓）**：「商品から入力する」開閉式の電卓で、売れた商品×個数を入力し、「個数・メモに反映させる」で個数の合計を「個数（月）」に転記し、メモ欄に「【売れた商品】・商品名 ×n …（計n個）」の形で書き出す（2026/10/01〜、[decisions/54](../decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）。押し直すと前回の自動出力部分（`【売れた商品】`〜`（計n個）`）だけを置き換え、手で書いたメモは残す。同じ商品を複数行に入れた場合は1行にまとめる。金額の計算・売上金額への転記はしない（売上金額は明細の合計をそのまま入力する）。経緯：[decisions/31](../decisions/31-artist-feedback-2026-08-11-number-input-ab-shop-invoice-material-clarity.md)で商品×単価から個数・売上金額を算出する電卓として追加→[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)でメモへの内訳追記を廃止（2026/09/29）→decisions/54で金額をなくし、商品名×個数のメモ書き出しを復活
- **メモ**：自由記述
- 商品（Item）・正確な販売日・振込日・原価・利益は保持しない（Saleは商品と紐付かない）
- 販売手数料そのものはSaleに保存しない。一覧・TOPで「売上金額」として表示する数値は、入力値（手数料天引き前）からSHOPS側の販売手数料率で都度自動計算した手取り額（[decisions/40](../decisions/40-sales-amount-shows-net-of-commission.md)、2026/08/17）
- 2026/10/01〜、表示する「売上金額」からは**諸経費も差し引く**（「売上 −（手数料率ぶん）− 諸経費」。[decisions/54](../decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）。一覧の金額セルの補足は「¥50,000 − 手数料20% − 諸経費¥300」（諸経費が0のときは手数料だけ）。入力フォームのプレビューも「一覧には手数料20%と諸経費¥300を引いた¥39,700と表示されます。」のように諸経費込みで出す。保存データ（`totalSales`・`otherExpenses`）は変えず、計算は`lib/sales-commission.ts`の`calcNetSalesAmount()`に集約
- **まとめ先のある店舗（店舗B）の売上**（2026/10/01〜、[decisions/54](../decisions/54-subtract-expenses-merged-shop-sales-and-calculator-to-memo.md)）：店舗で店舗Bを選ぶと売上金額・諸経費の欄を出さず、「売上金額・諸経費は、店舗Aの記録にまとめて入力します」と案内して個数・電卓・メモだけにする（金額は0で保存。電卓は他の店舗と同じく個数とメモに反映する）。まとめ先を設定する前に金額ありで登録した過去の記録を編集するときは、その金額を消さずに残す。一覧では金額欄に「店舗Aに合算」と表示する（過去の金額ありの記録は、まとめ先の手数料率で計算した金額に「（店舗Aに合算）」を添える）
- 入力UIは単一フォームに統一（「しっかり入力／ザックリ入力」の2モード切り替えは廃止）。一覧・新規登録・更新まで実装済み（削除は未実装）。一覧各行の「編集」ボタンから同じフォームを編集モードで開ける
- 1店舗・1対象月につき1件が原則。新規登録フォームで既に同じ組み合わせの記録がある場合は警告し、そのまま編集に切り替えられる（[decisions/13](../decisions/13-sale-update-for-shop-month-uniqueness.md)）
- 一覧表示は対象月で絞り込めるプルダウンを備え、特定の月を選んでいる間は「対象月」列を省略して表示する（一覧見出しは「売上履歴（月）」、2026/08/08）

## 関連
- データ型：[データの型：Shop](../04-data-model.md#shop実装済み) / [データの型：Sale](../04-data-model.md#sale実装済み) / [データの型：ShopStatusLog](../04-data-model.md#shopstatuslog未実装)
- [decisions/11](../decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md) / [decisions/19](../decisions/19-artist-meeting-2026-08-08-field-adjustments.md) / [decisions/20](../decisions/20-shop-full-edit-and-last-visited-column.md) / [decisions/40](../decisions/40-sales-amount-shows-net-of-commission.md) / [decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)
- [目次に戻る](../README.md)
