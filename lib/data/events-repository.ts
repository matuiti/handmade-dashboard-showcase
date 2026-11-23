/**
 * イベント（Event）のデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Eventデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 仕様の詳細・検討経緯はdecisions/34参照。画像（複数枚＋画像ごとのメモ）は
 * 別テーブル（event-images-repository.ts）で1:多として持つ。
 *
 * スプレッドシート「Events」シートの列構成（1行目はヘッダー行）:
 * A:id  B:name  C:startDate  D:endDate  E:where  F:venueContact
 * G:personInCharge  H:personContact  I:memo  J:createdAt
 * K:salesAmount  L:salesQuantity  M:salesExpenses
 *
 * decisions/35（実装後レビュー）を受け、旧contactInfoをvenueContactに改称し、
 * personContact（先方担当者の連絡先）を新設した。
 *
 * decisions/53を受け、イベントの売上（売上金額・個数・諸経費）をK〜M列に追加した。
 * イベント終了後にまとめて1回入力する想定。空欄（null）は「未記録」で、0とは区別する
 * （0は「売上0円」として記録済み）。
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';
import {
  listEventImagesByEventId,
  replaceEventImagesForEvent,
  type EventImage,
  type EventImageLineInput,
} from './event-images-repository';

const SHEET_NAME = 'Events';
const DATA_RANGE = `${SHEET_NAME}!A2:M`;

export type Event = {
  id: string;
  name: string;
  startDate: string; // "YYYY-MM-DD"。単日開催の場合はendDateと同じ値
  endDate: string; // "YYYY-MM-DD"
  where: string; // 会場情報：場所
  venueContact: string; // 会場情報：会場の連絡先
  personInCharge: string; // 先方担当者情報：先方担当者名
  personContact: string; // 先方担当者情報：先方担当者の連絡先（任意）
  memo: string; // 出展方法・当日の記録・反省点など自由記述で一本化
  createdAt: string; // 登録日時（ISO文字列。サーバー側で自動設定）
  // 以下はイベントの売上（decisions/53）。null＝未記録（0とは区別する）
  salesAmount: number | null; // 売上金額（円）。販売手数料の概念がないためそのまま手取り
  salesQuantity: number | null; // 個数（複数日開催でも合計）
  salesExpenses: number | null; // 諸経費（円）。出展料など。表示・集計する売上金額からは差し引く（decisions/54）
};

/** 新規登録・更新時にフォームから受け取る入力値。id・createdAt はサーバー側で採番する。 */
export type EventInput = {
  name: string;
  startDate: string;
  endDate: string;
  where: string;
  venueContact: string;
  personInCharge: string;
  personContact: string;
  memo: string;
  salesAmount: number | null;
  salesQuantity: number | null;
  salesExpenses: number | null;
};

// 空欄は「未記録」としてnullにする（0と区別するため、Number('')の0にしない）
function toOptionalNumber(cell: string | undefined): number | null {
  if (cell === undefined || cell.trim() === '') return null;
  const value = Number(cell);
  return Number.isFinite(value) ? value : null;
}

function rowToEvent(row: string[]): Event {
  const [
    id,
    name,
    startDate,
    endDate,
    where,
    venueContact,
    personInCharge,
    personContact,
    memo,
    createdAt,
    salesAmount,
    salesQuantity,
    salesExpenses,
  ] = row;
  return {
    id: id ?? '',
    name: name ?? '',
    startDate: startDate ?? '',
    endDate: endDate ?? '',
    where: where ?? '',
    venueContact: venueContact ?? '',
    personInCharge: personInCharge ?? '',
    personContact: personContact ?? '',
    memo: memo ?? '',
    createdAt: createdAt ?? '',
    salesAmount: toOptionalNumber(salesAmount),
    salesQuantity: toOptionalNumber(salesQuantity),
    salesExpenses: toOptionalNumber(salesExpenses),
  };
}

function eventToRow(event: Event): (string | number)[] {
  return [
    event.id,
    event.name,
    event.startDate,
    event.endDate,
    event.where,
    event.venueContact,
    event.personInCharge,
    event.personContact,
    event.memo,
    event.createdAt,
    event.salesAmount ?? '',
    event.salesQuantity ?? '',
    event.salesExpenses ?? '',
  ];
}

/**
 * イベント一覧を取得する。「Events」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 * 開催日の新しい順ではなく、開始日の早い順（次に来るものが分かりやすい順）に並べて返す。
 */
export async function listEvents(): Promise<Event[]> {
  const rows = await getRange(DATA_RANGE);
  return rows
    .filter((row) => row.some((cell) => cell))
    .map(rowToEvent)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
}

/**
 * イベントを1件取得する（画像込み）。編集画面での初期表示用。
 * 該当idが見つからない場合はnullを返す。
 */
export async function getEventWithImages(
  id: string,
): Promise<{ event: Event; images: EventImage[] } | null> {
  const rows = await getRange(DATA_RANGE);
  const row = rows.find((r) => r[0] === id);
  if (!row) return null;

  const images = await listEventImagesByEventId(id);
  return { event: rowToEvent(row), images };
}

/**
 * イベントを新規登録し、あわせて画像も登録する。
 * id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createEvent(
  input: EventInput,
  imageLines: EventImageLineInput[] = [],
): Promise<{ event: Event; images: EventImage[] }> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const event: Event = { id, ...input, createdAt };
  await appendRow(DATA_RANGE, eventToRow(event));

  const images =
    imageLines.length > 0
      ? await replaceEventImagesForEvent(id, imageLines)
      : [];
  return { event, images };
}

/**
 * イベントを更新し、あわせて画像を洗い替えする。id が見つからない場合はエラーを投げる。
 * 削除された画像はDriveからも削除される（event-images-repository.ts参照）。
 */
export async function updateEvent(
  id: string,
  input: EventInput,
  imageLines: EventImageLineInput[],
): Promise<{ event: Event; images: EventImage[] }> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定されたイベントが見つかりません。');
  }
  const existing = rowToEvent(rows[rowIndex]);
  const event: Event = { id, ...input, createdAt: existing.createdAt };
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:M${rowNumber}`, [
    eventToRow(event),
  ]);

  const images = await replaceEventImagesForEvent(id, imageLines);
  return { event, images };
}

/**
 * イベントを削除する。紐づく画像（Drive上のファイル含む）も道連れで削除する
 * （EventImageはEventの子データという扱いのため、他マスタのような参照ブロックはしない）。
 */
export async function deleteEvent(id: string): Promise<void> {
  const events = await listEvents();
  const remaining = events.filter((event) => event.id !== id);
  if (remaining.length === events.length) {
    throw new Error('指定されたイベントが見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:M${lastRow}`,
      remaining.map(eventToRow),
    );
  }

  await replaceEventImagesForEvent(id, []);
}
