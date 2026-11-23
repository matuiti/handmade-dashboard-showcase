/**
 * 売上（Sale）のデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Saleデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 作家ヒアリングを受け、原価・利益の精緻な自動計算を諦めてシンプルな入力に
 * 統一した（decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md 参照）。
 * 「しっかり入力／ザックリ入力」の2モードは廃止し、商品（Item）とも紐付かない。
 *
 * スプレッドシート「Sales」シートの列構成（1行目はヘッダー行）:
 * A:id  B:shopId  C:targetMonth  D:quantity  E:totalSales  F:otherExpenses  G:memo  H:createdAt
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';

const SHEET_NAME = 'Sales';
const DATA_RANGE = `${SHEET_NAME}!A2:H`;

export type Sale = {
  id: string;
  shopId: string;
  targetMonth: string; // 対象月（例: "2026-07"）
  quantity: number; // 該当月・該当店の合計個数
  totalSales: number; // 売上金額
  otherExpenses: number; // 諸経費（ラベル台紙代など）
  memo: string;
  createdAt: string; // 入力日時（ISO文字列）
};

/** 新規登録時にフォームから受け取る入力値。id・createdAt はサーバー側で採番する。 */
export type SaleInput = {
  shopId: string;
  targetMonth: string;
  quantity: number;
  totalSales: number;
  otherExpenses: number;
  memo: string;
};

/**
 * シートから読んだ対象月を "YYYY-MM" にそろえる。
 * 書き込みが USER_ENTERED のため、以前は "2026-09" が日付として解釈され、
 * セルの表示形式しだいで "2026-9" や "2026/09/01" の形で読み戻されることがあった。
 * 既存の行もここで正規化し、同じ月が別の月として扱われないようにする。
 */
function normalizeTargetMonth(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  const match = trimmed.match(/^(\d{4})[-/年.](\d{1,2})(?!\d)/);
  if (!match) return trimmed;
  return `${match[1]}-${match[2].padStart(2, '0')}`;
}

function rowToSale(row: string[]): Sale {
  const [id, shopId, targetMonth, quantity, totalSales, otherExpenses, memo, createdAt] = row;

  return {
    id: id ?? '',
    shopId: shopId ?? '',
    targetMonth: normalizeTargetMonth(targetMonth),
    quantity: Number(quantity) || 0,
    totalSales: Number(totalSales) || 0,
    otherExpenses: Number(otherExpenses) || 0,
    memo: memo ?? '',
    createdAt: createdAt ?? '',
  };
}

function saleToRow(
  id: string,
  input: SaleInput,
  createdAt: string,
): (string | number)[] {
  return [
    id,
    input.shopId,
    // 先頭の ' で文字列として保存させ、Sheets に日付と解釈されないようにする
    `'${input.targetMonth}`,
    input.quantity,
    input.totalSales,
    input.otherExpenses,
    input.memo,
    createdAt,
  ];
}

/**
 * 売上一覧を取得する。「Sales」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 * 新しい入力が先頭に来るように、対象月の降順で返す。
 */
export async function listSales(): Promise<Sale[]> {
  const rows = await getRange(DATA_RANGE);
  const sales = rows.filter((row) => row.some((cell) => cell)).map(rowToSale);
  return sales.sort((a, b) => (a.targetMonth < b.targetMonth ? 1 : -1));
}

/**
 * 売上を新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createSale(input: SaleInput): Promise<Sale> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await appendRow(DATA_RANGE, saleToRow(id, input, createdAt));
  return { id, ...input, createdAt };
}

/**
 * 売上を更新する（全項目editable）。1店舗・1対象月につき1件という前提のため、
 * 入力ミスの訂正は新規登録ではなくこちらを使う。id が見つからない場合はエラーを投げる。
 * createdAt は初回登録時の値を引き継ぐ。
 */
export async function updateSale(id: string, input: SaleInput): Promise<Sale> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定された売上が見つかりません。');
  }
  const createdAt = rows[rowIndex][7] ?? '';
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:H${rowNumber}`, [
    saleToRow(id, input, createdAt),
  ]);
  return { id, ...input, createdAt };
}

/**
 * 売上を削除する。Saleは他のマスタから参照されないため、参照チェックは不要
 * （decisions/16参照）。id が見つからない場合はエラーを投げる。
 */
export async function deleteSale(id: string): Promise<void> {
  const sales = await listSales();
  const remaining = sales.filter((sale) => sale.id !== id);
  if (remaining.length === sales.length) {
    throw new Error('指定された売上が見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:H${lastRow}`,
      remaining.map((sale) => saleToRow(sale.id, sale, sale.createdAt)),
    );
  }
}
