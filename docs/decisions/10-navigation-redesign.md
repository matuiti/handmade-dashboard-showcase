# 10. ナビゲーション再設計（PC常時表示ナビ + スマホはハンバーガーメニュー）

## 決めたこと

1. PC（`lg`以上）は横並びナビを常時表示のまま維持する。理由：TOP画面は「会議中に見ながらブレストする」用途であり、一覧性・クリック数の少なさが効くため
2. スマホ（`lg`未満）のみハンバーガーメニュー（shadcn Sheet）に収納する。ハンバーガーアイコンはヘッダー右端に配置し、Sheetも右からスライドして開く（日本語圏のアプリでは右上配置が一般的なため）
3. ユーザー名（ロール名）・ログイン/ログアウトボタンは、ハンバーガーには含めずヘッダー右側に常時表示のまま変更しない
4. レビュー用ロールプレビュートグルは、当初Header右側に置いていたが、狭い画面でユーザー名・ログアウトボタンと詰まって見栄えが悪くなったため、Headerから切り離し「お試し版：作業管理ダッシュボード」バナー（`src/app/layout.tsx`）の右端に移設した。開発・レビュー期間限定の機能であり、常時使うログイン情報と役割が異なるため、置き場所としても適切と判断
5. PCナビの見た目を、素のテキストリンクからアイコン付きに変更した。アイコンライブラリは`lucide-react`を採用（`components.json`の`"iconLibrary": "lucide"`設定に沿い、既存のshadcn/base-uiコンポーネント一式との視覚的整合性を優先。Material Icons等の別系統は今回見送り）

## 実装方針

- `src/components/layout/nav-items.ts`：ナビ項目（href/label/icon）と現在地判定関数`isNavItemActive`を1箇所に集約。PC用・モバイル用の両方から参照する
- `src/components/layout/Nav/`：PC用の横並びナビ（`hidden lg:flex`）。`usePathname()`で現在地をハイライト
- `src/components/layout/Menu/`：モバイル専用（`lg:hidden`）。ハンバーガーアイコンで`shadcn`の`Sheet`（`src/components/ui/sheet.tsx`、`@base-ui/react/dialog`ベース）を開き、縦並びのナビを表示。リンクタップで自動的にSheetを閉じる（`SheetClose`でリンクをラップ）
- `src/components/layout/Header/`：左側に`<Nav />`（PCのみ表示）、右側に`<Login />`＋`<Menu />`（モバイルのみ表示、ハンバーガーは右端）という2グループ構成。左側は空div（`<div><Nav /></div>`）で常に囲み、モバイル時に`Nav`が`display:none`になっても`justify-between`が正しく機能するようにしている（囲まないと、右側グループしか実質的なflexアイテムが残らず左端に寄ってしまう）
- `src/app/layout.tsx`にあった暫定ナビ（Header実装前の名残）は削除。ナビゲーションは`Header`配下に統合済み
- `src/app/layout.tsx`の「お試し版」バナー：`RolePreviewToggle`を右端に配置。狭い画面（`sm`未満）ではバナー文言とトグルが横並びだと折り返してしまうため、`flex-col`（縦積み・トグルは`self-end`で右寄せ）→`sm`以上で`flex-row`に切り替える、Headerで検討したのと同じ考え方のレスポンシブ対応を入れている

## なぜPCは常時表示のままにしたか

- ナビ項目は現状5つ（将来のタスク管理追加後も6〜7程度の見込み）で、横並びで破綻する数ではない
- 全画面をハンバーガーに統一すれば実装は1系統で済むが、会議中に画面共有しながら操作する際、毎回メニューを開閉する手間が発生する。TOP画面の用途（[TOP](../02-screens/top.md)参照）を踏まえ、PCでは一覧性を優先した

## なぜアイコンライブラリをlucideのままにしたか

- `lucide-react`は元々`package.json`に依存として存在していたが未使用だった。「たまたま入っていたから」ではなく、`components.json`が`"iconLibrary": "lucide"`と明示しており、shadcnの部品（今回追加した`Sheet`の閉じるボタンなど）は元々lucideアイコンを内蔵する前提になっている
- Material Iconsのような塗り潰し系・別グリッド系のアイコンセットを混在させると、線画中心の`base-nova`スタイルと視覚的なトーンが揃わなくなる

## 関連
- [decisions/09](./09-member-ui-control-and-role-preview-toggle.md)
- [目次に戻る](../README.md)
