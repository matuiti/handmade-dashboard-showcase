# 34. イベント管理機能の設計

## 背景

作家の活動状況（本人・メンバー双方が把握できること）、複数イベントが重なったときの情報整理、記録として残すことによる次回への活用を目的に、ダッシュボードアプリへ「イベント管理」機能を追加することになった。`docs/02-screens/top.md`のTOP「section - イベント」は元々「直近の出展予定、イベントに向けた目標製作数のカウントダウン」という構想メモとして存在していたが、仕様未確定・未着手のままだった。今回、要望の洗い出しからAIとの討議を経て設計を確定した（2026/08/12）。

なお、`src/types/events.ts`・`docs/04-data-model.md`に既にあった`EventData`/`Event`のダミー型（`id/name/when/where/how/workLog/memo`）は、当時の仮の想定であり今回の要望とはズレがあったため採用せず、以下の内容で作り直す。

## 決定事項

### 1. データ型

```typescript
type Event = {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;          // 単日開催の場合はstartDateと同じ値
  where: string;
  contactInfo: string;    // 連絡先
  personInCharge: string; // 担当者
  memo: string;           // 出展方法・当日の記録・反省点など自由記述で一本化
  createdAt: Date;
};

type EventImage = {       // ItemRecipe/PurchaseMemoと同じ「別シートに1:多で持つ子テーブル」パターン
  id: string;
  eventId: string;
  url: string;            // Google Drive（decisions/23と同方式）
  memo: string;           // その画像に関するメモ
  isThumbnail: boolean;   // 一覧・TOPカードの代表画像として選ばれているか（1件のみtrue、任意選択）
  createdAt: Date;
};
```

- 当初の型定義案として、既存ダミー型を踏襲した`how`（出展方法）・`workLog`（当日の記録）・`memo`の3項目案も検討したが、討議の結果「登録時にどこに書けばいいか迷う」という懸念からユーザー判断で`memo`1本に統合した。
- 日付は当初「単一日付のみで十分では」という案も検討したが、`アトリエ空 企画展`（会期2週間）のような複数日開催の実例があるため、`startDate`/`endDate`を持たせる方式に決定した。
- サムネイル（代表画像）は当初`Event.thumbnailImageId`（`EventImage.id`への参照）という案を検討したが、他の子テーブル（`ItemRecipe`）が「保存のたびに全洗い替え、子テーブル側は親を一切参照し返さない」というシンプルな設計になっている点にならい、`EventImage.isThumbnail`という子テーブル自身が持つフラグ方式に変更した。親から子IDを参照する分の管理コスト（クライアント側での一時ID対応など）が不要になる。

### 2. 権限

- 登録・編集・削除は**admin限定**（Shop/Sale/Material/Itemなど他マスタと統一）。
- 閲覧は全員（admin/member）。TASKS画面のようなmemberコメント機能は今回は持たせない（採用しなかった案として記録）。

### 3. 画像保存方式

- 商品サムネイル（decisions/23）と同じGoogle Drive OAuth方式をそのまま流用する。新規の外部サービス契約・認証方式の追加は不要。
- Itemとの違いは「1商品につき1枚」ではなく「1イベントにつき複数枚＋画像ごとのメモ」である点。`EventImage`を子テーブルとして持つことで対応する。
- Event削除時は、紐づく`EventImage`の行とDrive上のファイルを道連れで削除する（Item削除時のサムネイル削除処理＝decisions/25・26と同じ考え方）。

### 4. 画面構成

- **TOP「イベント」セクション**：次のイベントまでの日数カウントダウン＋直近イベントのカードを数件、閲覧のみのラフな表示（TOPは「見るだけ」方針。[decisions/02](./02-why-top-view-only.md)参照）。当初構想にあった「目標製作数のカウントダウン」は伝達上の行き違いだったことが判明したため、今回のスコープからは外す。
- **`/events`ページ**：shadcn/ui の Calendar（月表示）＋一覧（詳細パネルはトグル開閉。[decisions/12](./12-toggle-open-close-detail-panels.md)踏襲）を併用する。登録・編集・削除フォームはadmin限定。
- 「記録として残す」ことも目的の一つのため、過去のイベントは削除せず一覧に残す。ただしTOPやカレンダーでは今後の予定を中心に見せたいため、終了済みイベントの表示の出し分け（SHOPSの取引終了バッジ＝[decisions/20](./20-shop-full-edit-and-last-visited-column.md)と同様の考え方）を実装時に検討する。

## 実装状況（2026/08/12、実装完了）

- `lib/data/events-repository.ts` / `lib/data/event-images-repository.ts`：Event/EventImageのCRUD。画像はItemRecipeと同じ「洗い替え」方式（`replaceEventImagesForEvent`）で、Event削除・更新時に不要になった画像はDrive側のファイルも削除する
- `src/app/api/events/route.ts`（GET一覧・POST登録）/ `src/app/api/events/[id]/route.ts`（GET単体・PUT更新・DELETE削除）/ `src/app/api/events/images/route.ts`（画像アップロード専用。`/api/items/thumbnail`と同方式）
- `src/app/events/page.tsx`：自作の月表示カレンダー（新規ライブラリ導入は見送り、既存のTailwindスタイルで完結する最小限のグリッド実装）＋一覧（トグル開閉の詳細パネル）＋登録・編集フォーム（画像の複数枚管理・代表画像のラジオ選択込み）
- `src/app/home/components/EventsSection/index.tsx`：TOPのイベントセクション（次のイベントまでのカウントダウン・直近イベントのカード、閲覧のみ）。TOPページ（`src/app/page.tsx`）に組み込み済み
- ナビ（`src/components/layout/nav-items.ts`）に「イベント」リンクを追加
- スプレッドシート側に`Events`・`EventImages`シートをヘッダー行込みで新規作成済み
- 旧ダミー型`src/types/events.ts`は削除済み（Material/Item等と同じ扱い。実体は`events-repository.ts`のEvent型に統合）
- `tsc --noEmit`・`eslint`とも通過。実機確認は、AI側はブラウザ操作ツールが利用できなかったため、起動中のdevサーバーに対しdev用ログインバイパス経由でAPIを直接叩く形で実施（登録・画像アップロード・更新・削除とカスケードでの画像削除、日本語データの保存・取得まで確認）。その後、ユーザー自身のブラウザで`/events`・TOPを目視確認し、問題なしとの確認を得た（2026/08/12）
- 実機確認用に投入したダミーイベント11件（過去・開催中・複数日開催・画像付きなどパターン別）は、作家への説明時にもイメージしやすいという理由でテスト用スプレッドシートに**意図的に残してある**（削除しない運用）

## 関連

- [02-screens/top.md](../02-screens/top.md)（TOPのイベントセクション構想の初出）
- [02-screens/events.md](../02-screens/events.md)（画面仕様）
- [04-data-model.md](../04-data-model.md)（Event/EventImage型）
- [decisions/23](./23-thumbnail-image-google-drive-decision.md)（Google Drive画像保存方式）
- [decisions/12](./12-toggle-open-close-detail-panels.md)（トグル開閉パネル規約）
