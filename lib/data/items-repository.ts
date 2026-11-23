/**
 * 商品（Item）マスタのデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Itemデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 作家ヒアリングを受け、原価・粗利の自動計算まわりは廃止しシンプルなカタログにした
 * （decisions/11参照）。材料の紐付け（ItemRecipe）は2026/09/29に廃止した（decisions/42参照）。
 *
 * スプレッドシート「Items」シートの列構成（1行目はヘッダー行）:
 * A:id  B:name  C:price  D:memo  E:thumbnailUrl  F:genreId
 *
 * A〜E列は在庫チェックアプリ（handmade-inventory）が`Items!A2:E`で読み取り専用参照しているため
 * 並びを変えない。ジャンル（2026/09/29追加、decisions/43）は参照契約を壊さないよう末尾のF列に足した。
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';
import { deleteThumbnail } from './drive-client';

const SHEET_NAME = 'Items';
const DATA_RANGE = `${SHEET_NAME}!A2:F`;

export type Item = {
  id: string;
  name: string;
  price: number; // 販売価格
  memo: string;
  thumbnailUrl: string; // サムネイル画像URL（Google Drive。未設定は空文字。decisions/23参照）
  genreId: string; // 所属ジャンルのid（Genresシート。未分類は空文字。decisions/43参照）
};

/** 新規登録・更新時にフォームから受け取る入力値。id はサーバー側で採番する。 */
export type ItemInput = {
  name: string;
  price: number;
  memo: string;
  thumbnailUrl: string;
  genreId: string;
};

function rowToItem(row: string[]): Item {
  const [id, name, price, memo, thumbnailUrl, genreId] = row;
  return {
    id: id ?? '',
    name: name ?? '',
    price: Number(price) || 0,
    memo: memo ?? '',
    thumbnailUrl: thumbnailUrl ?? '',
    genreId: genreId ?? '',
  };
}

function itemToRow(id: string, input: ItemInput): (string | number)[] {
  return [
    id,
    input.name,
    input.price,
    input.memo,
    input.thumbnailUrl,
    input.genreId,
  ];
}

/**
 * 商品一覧を取得する。「Items」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 * 一覧・選択プルダウンどちらでも探しやすいよう、名前順（かな読み順）に並べて返す。
 */
export async function listItems(): Promise<Item[]> {
  const rows = await getRange(DATA_RANGE);
  return rows
    .filter((row) => row.some((cell) => cell))
    .map(rowToItem)
    .sort((a, b) => a.name.localeCompare(b.name, 'ja'));
}

/**
 * 商品を新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createItem(input: ItemInput): Promise<Item> {
  const id = crypto.randomUUID();
  await appendRow(DATA_RANGE, itemToRow(id, input));
  return { id, ...input };
}

/**
 * 商品を更新する。id が見つからない場合はエラーを投げる。
 * サムネイルが差し替え・削除された場合、古い画像はDriveからも削除する（decisions/25参照）。
 */
export async function updateItem(
  id: string,
  input: ItemInput,
): Promise<Item> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定された商品が見つかりません。');
  }
  const previousThumbnailUrl = rows[rowIndex][4] ?? '';
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:F${rowNumber}`, [
    itemToRow(id, input),
  ]);

  if (previousThumbnailUrl && previousThumbnailUrl !== input.thumbnailUrl) {
    await deleteThumbnail(previousThumbnailUrl);
  }

  return { id, ...input };
}

/**
 * 商品を削除する。サムネイルが設定されていた場合、Drive側のファイルも削除する
 * （decisions/25参照）。
 */
export async function deleteItem(id: string): Promise<void> {
  const items = await listItems();
  const target = items.find((item) => item.id === id);
  if (!target) {
    throw new Error('指定された商品が見つかりません。');
  }
  const remaining = items.filter((item) => item.id !== id);

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:F${lastRow}`,
      remaining.map((item) => itemToRow(item.id, item)),
    );
  }

  if (target.thumbnailUrl) {
    await deleteThumbnail(target.thumbnailUrl);
  }
}

/**
 * 指定ジャンルに属する商品を「未分類」（genreIdを空文字）に戻す。
 * ジャンル削除時に、存在しないジャンルを指したままの商品が残らないようにするため（decisions/43）。
 */
export async function clearGenreFromItems(genreId: string): Promise<void> {
  const rows = await getRange(DATA_RANGE);
  if (!rows.some((row) => row[5] === genreId)) return;
  const lastRow = rows.length + 1; // 1行目はヘッダーのため+1
  await setRange(
    `${SHEET_NAME}!F2:F${lastRow}`,
    rows.map((row) => [row[5] === genreId ? '' : (row[5] ?? '')]),
  );
}
