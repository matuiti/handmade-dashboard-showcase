/**
 * イベント画像（EventImage）のデータアクセス層。
 *
 * Event 1件につき画像0〜複数枚（画像ごとにメモを残せる）を持つ、
 * 「別シートに1:多で持つ子テーブル」の構成。画像本体はGoogle Drive（decisions/23と
 * 同方式、lib/data/drive-client.ts）に保存し、ここではURL・メモのみ持つ。
 *
 * 代表画像（isThumbnail）の概念はdecisions/35で廃止した。TOPカードのサムネイル表示自体を
 * やめたことで使い道がなくなったため。画像は単純な写真一覧＋メモとして扱う。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   EventImageデータにアクセスする（sheets-client を直接叩かない）。
 *
 * スプレッドシート「EventImages」シートの列構成（1行目はヘッダー行）:
 * A:id  B:eventId  C:url  D:memo  E:createdAt
 */
import { getRange, clearRange, setRange } from './sheets-client';
import { deleteThumbnail } from './drive-client';

const SHEET_NAME = 'EventImages';
const DATA_RANGE = `${SHEET_NAME}!A2:E`;

export type EventImage = {
  id: string;
  eventId: string;
  url: string;
  memo: string;
  createdAt: string;
};

/** Event編集画面の画像リストから受け取る、1枚あたりの入力値 */
export type EventImageLineInput = {
  url: string;
  memo: string;
};

function rowToEventImage(row: string[]): EventImage {
  const [id, eventId, url, memo, createdAt] = row;
  return {
    id: id ?? '',
    eventId: eventId ?? '',
    url: url ?? '',
    memo: memo ?? '',
    createdAt: createdAt ?? '',
  };
}

function eventImageToRow(image: EventImage): (string | number)[] {
  return [image.id, image.eventId, image.url, image.memo, image.createdAt];
}

/**
 * 画像全件を取得する。「EventImages」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 */
export async function listEventImages(): Promise<EventImage[]> {
  const rows = await getRange(DATA_RANGE);
  return rows.filter((row) => row.some((cell) => cell)).map(rowToEventImage);
}

/**
 * 特定のEventに紐づく画像だけを取得する。編集画面の画像一覧表示用。
 */
export async function listEventImagesByEventId(
  eventId: string,
): Promise<EventImage[]> {
  const images = await listEventImages();
  return images.filter((image) => image.eventId === eventId);
}

/**
 * 指定したEventの画像を洗い替えする（既存の該当eventId行を全削除→新しい内容で再登録）。
 * 他Eventの行には影響しない。
 *
 * 洗い替えで消える画像（旧urlのうち新しいlinesに含まれないもの）は、Drive上のファイルも
 * あわせて削除する（decisions/25と同じ考え方。ベストエフォート、失敗しても例外は投げない）。
 */
export async function replaceEventImagesForEvent(
  eventId: string,
  lines: EventImageLineInput[],
): Promise<EventImage[]> {
  const existing = await listEventImages();
  const others = existing.filter((image) => image.eventId !== eventId);
  const previousForEvent = existing.filter((image) => image.eventId === eventId);

  const createdAt = new Date().toISOString();
  const newImages: EventImage[] = lines
    .filter((line) => line.url)
    .map((line) => ({
      id: crypto.randomUUID(),
      eventId,
      url: line.url,
      memo: line.memo,
      createdAt,
    }));

  const newUrls = new Set(newImages.map((image) => image.url));
  const removedUrls = previousForEvent
    .filter((image) => !newUrls.has(image.url))
    .map((image) => image.url);
  await Promise.all(removedUrls.map((url) => deleteThumbnail(url)));

  const all = [...others, ...newImages];
  await clearRange(DATA_RANGE);
  if (all.length > 0) {
    const lastRow = all.length + 1; // 1行目はヘッダーのため+1
    await setRange(`${SHEET_NAME}!A2:E${lastRow}`, all.map(eventImageToRow));
  }

  return newImages;
}
