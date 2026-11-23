/**
 * 「その他の仕入れメモ」のデータアクセス層。
 *
 * 目的：仕入先（Supplier）マスタは「まとめて仕入れる取引先」を登録する場所という
 * イメージが強く、100均や雑貨店などで少量・単発的に買った材料はここに書きづらい、
 * という作家からのフィードバックを受けて追加。特定の仕入先に紐付けない、
 * 自由文だけの軽量なメモ履歴。
 *
 * スプレッドシート「PurchaseMemos」シートの列構成（1行目はヘッダー行）:
 * A:id  B:note  C:createdAt
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';
import { todayInJst } from '../jst-date';

const SHEET_NAME = 'PurchaseMemos';
const DATA_RANGE = `${SHEET_NAME}!A2:C`;

export type PurchaseMemo = {
  id: string;
  note: string; // 買ったもの・買った場所など自由文
  createdAt: string; // 記録日（自動設定。"YYYY-MM-DD"）
};

export type PurchaseMemoInput = {
  note: string;
};

function rowToMemo(row: string[]): PurchaseMemo {
  const [id, note, createdAt] = row;
  return {
    id: id ?? '',
    note: note ?? '',
    createdAt: createdAt ?? '',
  };
}

/**
 * メモの一覧を取得する。記録日の新しい順に並び替えて返す。
 */
export async function listPurchaseMemos(): Promise<PurchaseMemo[]> {
  const rows = await getRange(DATA_RANGE);
  const memos = rows.filter((row) => row.some((cell) => cell)).map(rowToMemo);
  return memos.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/**
 * メモを新規登録する。記録日はサーバー側で自動設定する。
 */
export async function createPurchaseMemo(
  input: PurchaseMemoInput,
): Promise<PurchaseMemo> {
  const id = crypto.randomUUID();
  const createdAt = todayInJst();
  await appendRow(DATA_RANGE, [id, input.note, createdAt]);
  return { id, note: input.note, createdAt };
}

/**
 * メモ本文を更新する（記録日は変更しない）。id が見つからない場合はエラーを投げる。
 */
export async function updatePurchaseMemo(
  id: string,
  input: PurchaseMemoInput,
): Promise<PurchaseMemo> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定されたメモが見つかりません。');
  }
  const existing = rowToMemo(rows[rowIndex]);
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:C${rowNumber}`, [
    [id, input.note, existing.createdAt],
  ]);
  return { id, note: input.note, createdAt: existing.createdAt };
}

/**
 * メモを1件削除する（全件洗い替え方式。他マスタの削除実装と同じパターン）。
 */
export async function deletePurchaseMemo(id: string): Promise<void> {
  const rows = await getRange(DATA_RANGE);
  const memos = rows.filter((row) => row.some((cell) => cell)).map(rowToMemo);
  const remaining = memos.filter((memo) => memo.id !== id);
  if (remaining.length === memos.length) {
    throw new Error('指定されたメモが見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:C${lastRow}`,
      remaining.map((memo) => [memo.id, memo.note, memo.createdAt]),
    );
  }
}
