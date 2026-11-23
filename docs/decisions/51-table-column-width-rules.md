# 51. 一覧表の見出しは折り返さず、長文の列には最低幅を、URLはセル内で横スクロールさせる

- 日付：2026/10/01
- 状態：実装済み

## 背景

納品後、スマホで一覧表を見ると列の幅がおかしくなる箇所が見つかった。

1. 表見出しの多くが折り返し可能で（42個中7個だけが`whitespace-nowrap`）、狭い画面では「タスク内容」「販売価格（円）」などの見出しが縦に折れる
2. メモ・タスク名など長い文章が入る列に最低幅がなく、ブラウザが他の列（折り返さない列）を優先して幅を配るため、2〜3文字分の幅に潰れて行が縦に極端に長くなる。スマホ幅のタスク一覧では「タスク内容」列が約74pxになり、1行が3000pxを超えていた（[decisions/50](./50-row-action-buttons-and-scroll-shadow.md)の実機確認で発覚）
3. 仕入れ先のURLは、列が広がりすぎないよう`break-all`で途中から折り返していたため、URLとして読みづらかった
4. 商品一覧のサムネイル列は、画像に付く共通スタイル（`max-width: 100%`）のせいで列が34pxに潰れ、画像枠が細い線になっていた

## 決定

表の共通ルールとして、[decisions/46](./46-pin-action-column-to-right-edge-in-all-tables.md)・[decisions/50](./50-row-action-buttons-and-scroll-shadow.md)と同じく `src/components/ui/tableScroll.tsx` にクラスをまとめ、全ページの表で使う。

- **見出しは折り返さない**：`<thead>`に`tableHeadClass`を付ける（`whitespace-nowrap`が各`th`に継承される）。見出しの幅がそのまま列の最低幅になる
- **長文の列には最低幅と最大幅を付ける**：メモ・タスク名・タスク内容などのセルに`longTextCellClass`（`min-w-48 max-w-72`＝192〜288px）を付ける。潰れて縦長になるのを防ぎつつ、表が横に広がりすぎないようにする
  - 適用箇所：タスク（タスク名・タスク内容）、商品（メモ）、売上（メモ）、仕入れ先（メモ）
  - 文章そのものが長い場合（数百文字のタスク内容など）はこの幅でも行が長くなる。長文の省略表示＋展開は[decisions/52](./52-truncate-long-text-with-in-place-expand.md)で扱う
- **URLは折り返さず、セルの中だけで横スクロールする**：リンクを`urlCellScrollClass`（`min-w-40 max-w-72 overflow-x-auto whitespace-nowrap`）の要素で包む。現状、表にURLを出しているのは仕入れ先のみ
- 固定サイズの画像（サムネイル）を表に置くときは、共通スタイルの`max-width: 100%`で潰れないよう`max-w-none`を付ける

## 関連

- [decisions/46](./46-pin-action-column-to-right-edge-in-all-tables.md)（操作列の右端固定）
- [decisions/50](./50-row-action-buttons-and-scroll-shadow.md)（操作ボタンとスクロールの影）
