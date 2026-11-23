/**
 * 仕入先（Supplier）マスタのデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Supplierデータにアクセスする（sheets-client を直接叩かない）。
 *
 * スプレッドシート「Suppliers」シートの列構成（1行目はヘッダー行）:
 * A:id  B:name  C:url  D:memo
 *
 * 一覧・登録・更新・削除まで実装済み。画面上の表示名は「仕入れ先」（decisions/42参照）。
 */
import { getRange, appendRow, clearRange, setRange } from './sheets-client';

const SHEET_NAME = 'Suppliers';
const DATA_RANGE = `${SHEET_NAME}!A2:D`;

export type Supplier = {
  id: string;
  name: string;
  url: string;
  memo: string;
};

/** 新規登録時にフォームから受け取る入力値。id はサーバー側で採番する。 */
export type SupplierInput = {
  name: string;
  url: string;
  memo: string;
};

function rowToSupplier(row: string[]): Supplier {
  const [id, name, url, memo] = row;
  return {
    id: id ?? '',
    name: name ?? '',
    url: url ?? '',
    memo: memo ?? '',
  };
}

function supplierToRow(id: string, input: SupplierInput): (string | number)[] {
  return [id, input.name, input.url, input.memo];
}

/**
 * 仕入先一覧を取得する。「Suppliers」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 */
export async function listSuppliers(): Promise<Supplier[]> {
  const rows = await getRange(DATA_RANGE);
  return rows.filter((row) => row.some((cell) => cell)).map(rowToSupplier);
}

/**
 * 仕入先を新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createSupplier(input: SupplierInput): Promise<Supplier> {
  const id = crypto.randomUUID();
  await appendRow(DATA_RANGE, supplierToRow(id, input));
  return { id, ...input };
}

/**
 * 仕入先を更新する（全項目editable）。id が見つからない場合はエラーを投げる。
 */
export async function updateSupplier(
  id: string,
  input: SupplierInput,
): Promise<Supplier> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定された仕入先が見つかりません。');
  }
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:D${rowNumber}`, [
    supplierToRow(id, input),
  ]);
  return { id, ...input };
}

/**
 * 仕入先を削除する。以前は参照するMaterialがあればブロックしていたが、
 * 材料マスタの廃止により他から参照されなくなったため常に削除できる（decisions/42参照）。
 */
export async function deleteSupplier(id: string): Promise<void> {
  const suppliers = await listSuppliers();
  const remaining = suppliers.filter((supplier) => supplier.id !== id);
  if (remaining.length === suppliers.length) {
    throw new Error('指定された仕入先が見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:D${lastRow}`,
      remaining.map((supplier) => supplierToRow(supplier.id, supplier)),
    );
  }
}
