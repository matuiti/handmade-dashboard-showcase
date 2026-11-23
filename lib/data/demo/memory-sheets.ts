/**
 * デモ環境（DEMO_MODE=true）用の「メモリ上のスプレッドシート」。閲覧専用。
 *
 * sheets-client.ts と同じ関数を、Google Sheets APIの代わりにメモリ上の架空データで実装する。
 * 各リポジトリ（*-repository.ts）は sheets-client.ts 経由でしかデータに触らないため
 * （ダッシュボードの decisions/03）、ここを差し替えるだけでアプリ全体が架空データで動く。
 * Googleへの接続処理そのものを通らないので、デモから本物のスプレッドシートに届く経路はない。
 *
 * 書き込み系の関数（appendRow・setRange など）は、理由を伝えるエラーで断る。
 * はじめは書き込みもメモリ上に残す作りにしたが、Vercelではリクエストが複数のサーバー
 * （インスタンス）に振り分けられ、インスタンスごとにメモリが別になる。そのため「登録した
 * 内容が次の画面で消える」状態になったので、閲覧専用に切り替えた。入力チェックなどは
 * 書き込みの前に行われるので、フォームの動きはそのまま確かめられる。
 *
 * 読み込みで再現しているのは、リポジトリ側が実際に使っている範囲のSheets APIの挙動だけ：
 * - 範囲指定は "Sheet!A2:P" / "Sheet!A1:P1" / "Sheet!F2:F10" の形
 * - 文字列の2次元配列で返し、行末の空セルと末尾の空行は詰める
 * - 存在しないシートの読み込みは空配列（sheets-client.ts のフォールバックと同じ）
 *
 * ダッシュボード・在庫チェックアプリの公開用リポジトリで同じファイルを使っている。
 */

type Sheets = Map<string, string[][]>;

export const DEMO_READ_ONLY_MESSAGE =
  'デモ版のため、登録・編集・削除は保存されません（閲覧専用です）。';

type ParsedRange = {
  sheetName: string;
  startRow: number; // 0始まり
  startCol: number; // 0始まり
  endRow: number | null; // 0始まり・終端を含む。null＝シートの最後まで
  endCol: number | null; // 0始まり・終端を含む。null＝開始列のみ（"Sheet!A1" の形）
};

function columnToIndex(letters: string): number {
  return (
    letters
      .toUpperCase()
      .split('')
      .reduce((n, ch) => n * 26 + (ch.charCodeAt(0) - 64), 0) - 1
  );
}

function parseRange(range: string): ParsedRange {
  const match = range.match(/^(.+)!([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/i);
  if (!match) {
    throw new Error(`[demo] 解釈できない範囲指定です: ${range}`);
  }
  const [, sheetName, startColStr, startRowStr, endColStr, endRowStr] = match;
  return {
    sheetName,
    startRow: Number(startRowStr) - 1,
    startCol: columnToIndex(startColStr),
    endRow: endRowStr ? Number(endRowStr) - 1 : endColStr ? null : Number(startRowStr) - 1,
    endCol: endColStr ? columnToIndex(endColStr) : null,
  };
}

function trimTrailingEmpty<T>(values: T[], isEmpty: (v: T) => boolean): T[] {
  let end = values.length;
  while (end > 0 && isEmpty(values[end - 1])) end--;
  return values.slice(0, end);
}

async function rejectWrite(): Promise<never> {
  throw new Error(DEMO_READ_ONLY_MESSAGE);
}

/** sheets-client.ts と同じ形の関数一式 */
type MemorySheets = {
  getRange(range: string): Promise<string[][]>;
  getSpreadsheetMeta(): Promise<{ title: string; sheetNames: string[] }>;
  appendRow(range: string, row: (string | number)[]): Promise<void>;
  appendRows(range: string, rows: (string | number)[][]): Promise<void>;
  setRange(range: string, values: (string | number)[][]): Promise<void>;
  clearRange(range: string): Promise<void>;
  ensureSheet(sheetName: string, headers: string[]): Promise<void>;
};

/**
 * 1つのスプレッドシートに相当するメモリ上の表を作る。
 * 初期データはサーバーの起動後、最初に読まれたときに作る（日付が「今日」基準になるように）。
 */
export function createMemorySheets(
  createSeed: () => Sheets,
  title: string,
): MemorySheets {
  let sheets: Sheets | null = null;
  const getSheets = () => (sheets ??= createSeed());

  async function getRange(range: string): Promise<string[][]> {
    const { sheetName, startRow, startCol, endRow, endCol } = parseRange(range);
    const table = getSheets().get(sheetName);
    if (!table) return [];

    const lastRow = endRow ?? table.length - 1;
    const rows: string[][] = [];
    for (let r = startRow; r <= lastRow && r < table.length; r++) {
      const cells = (table[r] ?? []).slice(startCol, (endCol ?? startCol) + 1);
      rows.push(trimTrailingEmpty(cells, (cell) => cell === ''));
    }
    return trimTrailingEmpty(rows, (row) => row.length === 0).map((row) => [...row]);
  }

  async function getSpreadsheetMeta(): Promise<{
    title: string;
    sheetNames: string[];
  }> {
    return { title, sheetNames: Array.from(getSheets().keys()) };
  }

  return {
    getRange,
    getSpreadsheetMeta,
    appendRow: rejectWrite,
    appendRows: rejectWrite,
    setRange: rejectWrite,
    clearRange: rejectWrite,
    ensureSheet: rejectWrite,
  };
}
