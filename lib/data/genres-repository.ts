/**
 * 商品ジャンル（Genre）マスタのデータアクセス層（2026/09/29追加、decisions/43参照）。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Genreデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 商品ページのタイル表示と、在庫チェックアプリ（handmade-inventory）のアイテム選択タイルの
 * 分類に使う。商品側は Items シートのF列（genreId）でこのidを参照する。
 *
 * スプレッドシート「Genres」シートの列構成（1行目はヘッダー行）:
 * A:id  B:name  C:imageUrl
 *
 * タイルの並び順は「シート上の行の順番」をそのまま使う（並び順の列を持たない）。
 * 並べ替え時はシート全体を新しい順番で書き直す。シートが無ければ初回書き込み時に自動作成する。
 */
import {
  getRange,
  appendRow,
  setRange,
  clearRange,
  ensureSheet,
} from './sheets-client';
import { deleteThumbnail } from './drive-client';
import { clearGenreFromItems } from './items-repository';

const SHEET_NAME = 'Genres';
const HEADERS = ['id', 'name', 'imageUrl'];
const DATA_RANGE = `${SHEET_NAME}!A2:C`;

export type Genre = {
  id: string;
  name: string;
  imageUrl: string; // タイル背景画像のURL（Google Drive。未設定は空文字）
};

/** 新規登録・更新時にフォームから受け取る入力値。id はサーバー側で採番する。 */
export type GenreInput = {
  name: string;
  imageUrl: string;
};

function rowToGenre(row: string[]): Genre {
  const [id, name, imageUrl] = row;
  return { id: id ?? '', name: name ?? '', imageUrl: imageUrl ?? '' };
}

function genreToRow(genre: Genre): string[] {
  return [genre.id, genre.name, genre.imageUrl];
}

/** 全ジャンルを並び順どおりにシートへ書き直す（並べ替え・削除で使う洗い替え）。 */
async function rewriteAll(genres: Genre[]): Promise<void> {
  await clearRange(DATA_RANGE);
  if (genres.length > 0) {
    const lastRow = genres.length + 1; // 1行目はヘッダーのため+1
    await setRange(`${SHEET_NAME}!A2:C${lastRow}`, genres.map(genreToRow));
  }
}

/**
 * ジャンル一覧を並び順（シートの行順）で取得する。シート未作成時は空配列を返す。
 */
export async function listGenres(): Promise<Genre[]> {
  const rows = await getRange(DATA_RANGE);
  return rows.filter((row) => row.some((cell) => cell)).map(rowToGenre);
}

/** ジャンルを新規登録する。並び順は末尾になる。 */
export async function createGenre(input: GenreInput): Promise<Genre> {
  await ensureSheet(SHEET_NAME, HEADERS);
  const genre: Genre = { id: crypto.randomUUID(), ...input };
  await appendRow(DATA_RANGE, genreToRow(genre));
  return genre;
}

/**
 * ジャンル名・画像を更新する。画像が差し替え・削除された場合、古い画像はDriveからも削除する
 * （商品サムネイルと同じ扱い。decisions/25参照）。
 */
export async function updateGenre(
  id: string,
  input: GenreInput,
): Promise<Genre> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定されたジャンルが見つかりません。');
  }
  const previousImageUrl = rows[rowIndex][2] ?? '';
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  const genre: Genre = { id, ...input };
  await setRange(`${SHEET_NAME}!A${rowNumber}:C${rowNumber}`, [
    genreToRow(genre),
  ]);

  if (previousImageUrl && previousImageUrl !== input.imageUrl) {
    await deleteThumbnail(previousImageUrl);
  }
  return genre;
}

/**
 * ジャンルを削除する。属していた商品は削除せず「未分類」に戻す（decisions/43）。
 * 画像が設定されていた場合、Drive側のファイルも削除する。
 */
export async function deleteGenre(id: string): Promise<void> {
  const genres = await listGenres();
  const target = genres.find((genre) => genre.id === id);
  if (!target) {
    throw new Error('指定されたジャンルが見つかりません。');
  }

  await clearGenreFromItems(id);
  await rewriteAll(genres.filter((genre) => genre.id !== id));

  if (target.imageUrl) {
    await deleteThumbnail(target.imageUrl);
  }
}

/**
 * ジャンルの並び順を変更する。orderedIds は全ジャンルのidを新しい順番で並べたもの。
 * 画面を開いている間に別の人がジャンルを追加・削除していた場合に食い違うので、その時はエラーにする。
 */
export async function reorderGenres(orderedIds: string[]): Promise<Genre[]> {
  const genres = await listGenres();
  const byId = new Map(genres.map((genre) => [genre.id, genre]));
  if (
    orderedIds.length !== genres.length ||
    new Set(orderedIds).size !== orderedIds.length ||
    orderedIds.some((id) => !byId.has(id))
  ) {
    throw new Error(
      'ジャンルの一覧が最新ではありません。画面を再読み込みしてからやり直してください。',
    );
  }
  const reordered = orderedIds.map((id) => byId.get(id)!);
  await rewriteAll(reordered);
  return reordered;
}
