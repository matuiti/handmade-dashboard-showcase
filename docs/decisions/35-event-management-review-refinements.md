# 35. イベント管理機能の実装後レビューを受けた改善方針

## 背景

[decisions/34](./34-event-management-feature-design.md)で実装したイベント管理機能を、ユーザー自身が実際に触ってみた上でのレビューを受け、TOP・`/events`双方について複数の改善点を討議した（2026/08/12）。今回は方針決定のみで、**実装は次回以降のセッションで行う**。

## 決定事項

### 1. TOPカードのサムネイル表示を廃止

TOPイベントセクションのカードから画像表示自体をやめ、日付・イベント名・場所のみのシンプルなテキストカードにする。

### 2. サムネイル・代表画像（`isThumbnail`）機能自体を廃止

TOPカードのサムネイル表示をやめると、`EventImage.isThumbnail`フラグ（「複数枚のうちどれを代表画像にするか」という選択機能）の使い道がなくなる。詳細パネル側でも代表画像を表示する具体的な必要性が今のところないため、`isThumbnail`フラグとその選択UI（登録・編集フォームのラジオ選択）を丸ごと廃止する。

一方、「画像を複数枚登録し、画像ごとにメモを残せる」というギャラリー機能自体（decisions/34の目的である「記録としての活用」に直結する）は残す。代表画像の指定なしで、単純な写真一覧＋メモとして扱う。

`EventImage`型：

```typescript
type EventImage = {
  id: string;
  eventId: string;
  url: string;
  memo: string;   // その画像に関するメモ
  createdAt: Date;
  // isThumbnail は廃止（代表画像の概念自体を削除）
};
```

### 3. TOPカードのクリックで詳細へ遷移できるようにする

現状、TOPカードにはリンクがなく、詳細を見るには`/events`に移動して自分で該当イベントを探す必要がある。カードクリックで`/events`に遷移し、遷移後に自動でそのイベントの詳細パネルが開いた状態にする（例：`/events?event=<id>`のようなクエリで初期状態を制御）。

### 4. フィールド再編：会場情報と先方担当者情報を分離

現状の`where`（場所）・`contactInfo`（連絡先）・`personInCharge`（担当者）は、「連絡先が会場のものか先方担当者個人のものか曖昧」「『担当者』が誰を指すか分かりにくい（出展した本人ではなく、準備段階からやり取りする先方の窓口担当を指す想定）」という問題があった。

以下のように整理する：

```typescript
type Event = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;          // 単日開催の場合はstartDateと同じ値
  where: string;           // 会場情報：場所
  venueContact: string;    // 会場情報：会場の連絡先（旧contactInfo）
  personInCharge: string;  // 先方担当者情報：先方担当者名（「担当者」から改称、意味は変更なし）
  personContact: string;   // 先方担当者情報：先方担当者の連絡先（新設・任意入力）
  memo: string;            // 出展方法・当日の記録・反省点など自由記述で一本化（変更なし）
  createdAt: Date;
};
```

- `memo`は分割しない。`decisions/34`で「登録時にどこに書けばいいか迷う」という理由から複数項目案を退けて1本化した経緯があり、会場用・先方担当者用の専用メモを新設するとこの判断を覆すことになる。実際の運用実績がまだない段階で専用メモを増やすと同じ問題（書き分けの判断コスト）が再発するため、まずは現状の1本化メモのまま様子を見て、必要になった時点で追加を検討する（YAGNI）。
- UI上は「会場情報」「先方担当者情報」の2ブロックに分けて表示する（SHOPSの詳細情報パネルが「お店情報」「担当者情報」に分かれているのと同じ考え方。[decisions/19](./19-artist-meeting-2026-08-08-field-adjustments.md)参照）。

### 5. 「詳細を見る」押下時の視認性改善

一覧が縦に長い場合、「詳細を見る」を押しても一覧の下に展開された詳細パネルに気づきにくい問題があった。行内アコーディオン化も検討したが、[decisions/12](./12-toggle-open-close-detail-panels.md)の「一覧の下に詳細パネルを表示する」規約（他画面共通）を崩さないよう、押下時に詳細パネルへ自動スムーズスクロールする対応を採用する。

### 6. レスポンシブレイアウトの改善

`/events`ページは`grid grid-cols-1 lg:grid-cols-[minmax(0,320px)_1fr]`で、`lg`未満では1カラムになりカレンダーが親幅いっぱいに広がる。カレンダーの日付マスは`aspect-square`で正方形を保つため、幅が広がるほどマスも巨大化して見づらくなる。カレンダー自体に`max-w-md mx-auto`程度の上限を設け、1カラム時でも大きくなりすぎないようにする。

## 実装状況

実装・`tsc`・`eslint`・`next build`とも完了（2026/08/12）。①〜⑥すべて`lib/data/events-repository.ts`・`event-images-repository.ts`・APIルート・`src/app/events/page.tsx`・TOPの`EventsSection`に反映済み。

スプレッドシート側の列変更（`Events`のcontactInfo→venueContact改称・personContact列の挿入、`EventImages`のisThumbnail列削除）は、列の挿入・削除を伴う移行のため、フェーズ9（ITEMS/MATERIALS簡素化）のときと同様にAI側からの直接実行は見送り、`scripts/migrate-events-fields.mjs`（一度きり実行用、実行後は削除可）を用意してユーザー自身の端末で実行してもらう形にした。

ブラウザでの目視確認は、Playwright MCPサーバー（`.mcp.json`で追加）を導入した上で本セッション内で実施し、①〜⑥すべて問題なしと確認済み（詳細は作業日誌に記録。公開版には含めていない）。

## 関連

- [decisions/34](./34-event-management-feature-design.md)（イベント管理機能の元の設計）
- [decisions/12](./12-toggle-open-close-detail-panels.md)（トグル開閉パネル規約）
- [decisions/19](./19-artist-meeting-2026-08-08-field-adjustments.md)（SHOPS詳細パネルの「お店情報」「担当者情報」2ブロック分割の前例）
- [02-screens/events.md](../02-screens/events.md)（画面仕様）
- [04-data-model.md](../04-data-model.md)（Event/EventImage型）
