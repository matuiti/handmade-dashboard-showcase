# ② ITEMS - 商品管理

**閲覧：全員 / 編集：管理者のみ**

作品ごとの商品カタログ。ジャンル別のタイルから商品を探す形（2026/09/29〜）。

> **note（2026/08/07、[decisions/11](../decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md)参照）**
> 作家ヒアリングを受け、原価・粗利の自動計算（材料費・作業費・原価合計・粗利）を廃止した。
>
> **note（2026/09/29、[decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md)・[decisions/43](../decisions/43-item-genres-and-genre-tile-layout.md)参照）**
> クライアント打ち合わせを受け、①一覧の「**使用材料**」列と、編集画面の材料紐付け（ItemRecipe）は**廃止済み**（材料マスタ自体も廃止したため。[decisions/42](../decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md)）、②商品に「**ジャンル**」を追加し、商品ページをジャンル別のタイル表示にした（**実装済み**）。

## 画面の流れ（実装済み）
- **トップ（`/items`）**：ジャンルのタイルを並べる（PC4列・スマホ2列）。背景は登録した画像（文字が読めるよう暗く重ねる。画像なしはグレーのグラデーション）、中央にジャンル名と商品の種類数（「◯種」表示。2026/10/01に「◯点」から変更。1商品＝1種類で、在庫の個数と紛らわしくないように）。並びは「ジャンルを管理」で決めた順
  - ジャンルの後ろに、ジャンル未設定の商品がある時だけ「**未分類**」、最後に常に「**すべての商品**」のタイルを出す
- **ジャンルを開いた画面（`/items?genre=<id>`）**：そのジャンルの商品を表（サムネイル・商品名・販売価格・メモ・編集/削除）で出す。「← ジャンル一覧へ」かブラウザの「戻る」でタイルに戻る。「すべての商品」（`?genre=all`）では表にジャンル列を足す。「未分類」は`?genre=unassigned`
- **商品の登録・編集（管理者）**：右上の「＋ 商品を登録」、または表の「編集」。フォームを開いている間はタイル・一覧を隠してフォームだけを出す。保存・キャンセル後は元いた画面に戻る。ジャンルを開いた状態から登録すると、そのジャンルが最初から選ばれている
- **ジャンルの管理（管理者）**：右上の「ジャンルを管理」で管理画面に切り替わる。ジャンルの追加・名前と背景画像の変更・削除・↑↓での並べ替えができる。削除すると、そのジャンルの商品は「未分類」に戻る（商品は消えない。確認ダイアログで点数を伝える）

## 管理項目（実装済み）
- **基本情報**：商品名、ジャンル（1商品に1つ。未設定なら「未分類」）、メモ、サムネイル画像
- **マネー情報**：販売価格
- 材料費・作業費・原価合計・粗利は廃止済み。表からも登録・編集フォームからも除いた
- サムネイル画像：登録・編集フォームでファイルを選択するとその場でプレビュー表示され、実際のGoogle Driveへのアップロードは「登録する」「更新する」で保存を確定したタイミングで行われる（キャンセル時にDrive上へ無駄なファイルが残らないための設計。2026/08/08、[decisions/23](../decisions/23-thumbnail-image-google-drive-decision.md)）。一覧表にも小さく表示される
- **ジャンル**：ジャンル名とタイルの背景画像。背景画像の扱い（保存時にアップロード・差し替え時に古い画像を削除）はサムネイル画像と同じ。在庫チェックアプリ（handmade-inventory）も記録画面のアイテム選択タイルの分類に使う（[decisions/43](../decisions/43-item-genres-and-genre-tile-layout.md)）

## 管理項目（将来構想。今回は未着手）
- タグ（※カテゴリーは「ジャンル」で代替した）
- 製造情報：伴う作業（工程）
- 在庫情報：在庫数（手持ち / 委託先ごとの内訳）

## 関連
- [権限設計](../01-login.md)
- データ型：[データの型：Item](../04-data-model.md#item実装済み) / [Genre](../04-data-model.md#genre実装済み)
- 実装コード：`lib/data/items-repository.ts` / `lib/data/genres-repository.ts` / `lib/data/drive-client.ts` / `src/app/items/page.tsx` / `src/app/items/components/`
- [decisions/11](../decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md) / [decisions/19](../decisions/19-artist-meeting-2026-08-08-field-adjustments.md) / [decisions/23](../decisions/23-thumbnail-image-google-drive-decision.md) / [decisions/41](../decisions/41-client-meeting-2026-09-spec-change.md) / [decisions/42](../decisions/42-materials-page-renamed-to-suppliers-and-material-master-removed.md) / [decisions/43](../decisions/43-item-genres-and-genre-tile-layout.md)
- [目次に戻る](../README.md)
