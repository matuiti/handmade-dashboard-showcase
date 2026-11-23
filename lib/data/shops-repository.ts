/**
 * 店舗（Shop）マスタのデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Shopデータにアクセスする（sheets-client を直接叩かない）。
 *
 * スプレッドシート「Shops」シートの列構成（1行目はヘッダー行）:
 * A:id  B:shopName  C:commissionRate  D:membershipFee  E:closingDay
 * F:tel  G:address  H:contractStartedAt  I:managerName  J:managerTel
 * K:managerMemo  L:memo  M:depositCycle  N:contractEndedAt  O:lastVisitedAt
 * P:salesMergedIntoShopId
 *
 * 一覧・登録・更新（全項目editable）・削除まで実装済み（decisions/20参照。
 * 当初は更新UIを`lastVisitedAt`のみに絞っていたが、登録後も全項目を編集したい
 * という要望を受け、他マスタ（Supplier等）と同じ全項目編集フォームに変更した）。
 * 削除は、この店舗を参照するSaleが存在する場合はブロックする（decisions/16参照）。
 *
 * 2026/10/01〜：P列`salesMergedIntoShopId`（売上金額のまとめ先の店舗id）を追加（decisions/54）。
 * 明細が1つにまとまっている店舗（店舗B→店舗A）で、売上金額・諸経費はまとめ先にだけ
 * 入力し、TOPでは1つの系列として合算する。空欄なら通常の店舗。まとめは1段だけにする。
 */
import { getRange, appendRow, clearRange, setRange } from './sheets-client';
import { listSales } from './sales-repository';

const SHEET_NAME = 'Shops';
const HEADER_RANGE = `${SHEET_NAME}!A1:P1`;
const DATA_RANGE = `${SHEET_NAME}!A2:P`;

export type Shop = {
  id: string;
  shopName: string;
  commissionRate: number; // 販売手数料率（%）
  membershipFee: number; // 年会費
  closingDay: string; // 締め日（例: "20日", "月末"）
  tel: string;
  address: string;
  contractStartedAt: string; // 取引開始日（"YYYY-MM-DD"）。未入力の場合は空文字
  contractEndedAt: string; // 取引終了日（"YYYY-MM-DD"）。取引継続中は空文字
  managerInfo: {
    name: string;
    tel: string;
    memo: string;
  };
  memo: string; // 店舗メモ（店の特徴などの自由記述）
  depositCycle: string; // 振込日（契約条件。例: "翌月末"。列名・データ型はUI表示ラベル変更前から維持）
  lastVisitedAt: string; // 最後に訪れた日（"YYYY-MM-DD"）。未訪問・未入力の場合は空文字
  salesMergedIntoShopId: string; // 売上金額のまとめ先の店舗id。通常の店舗は空文字（decisions/54）
};

/** 新規登録・更新時にフォームから受け取る入力値。id はサーバー側で採番する。 */
export type ShopInput = {
  shopName: string;
  commissionRate: number;
  membershipFee: number;
  closingDay: string;
  tel: string;
  address: string;
  contractStartedAt: string;
  contractEndedAt: string;
  managerInfo: {
    name: string;
    tel: string;
    memo: string;
  };
  memo: string;
  depositCycle: string;
  lastVisitedAt: string;
  salesMergedIntoShopId: string;
};

function rowToShop(row: string[]): Shop {
  const [
    id,
    shopName,
    commissionRate,
    membershipFee,
    closingDay,
    tel,
    address,
    contractStartedAt,
    managerName,
    managerTel,
    managerMemo,
    memo,
    depositCycle,
    contractEndedAt,
    lastVisitedAt,
    salesMergedIntoShopId,
  ] = row;

  return {
    id: id ?? '',
    shopName: shopName ?? '',
    commissionRate: Number(commissionRate) || 0,
    membershipFee: Number(membershipFee) || 0,
    closingDay: closingDay ?? '',
    tel: tel ?? '',
    address: address ?? '',
    contractStartedAt: contractStartedAt ?? '',
    contractEndedAt: contractEndedAt ?? '',
    managerInfo: {
      name: managerName ?? '',
      tel: managerTel ?? '',
      memo: managerMemo ?? '',
    },
    memo: memo ?? '',
    depositCycle: depositCycle ?? '',
    lastVisitedAt: lastVisitedAt ?? '',
    salesMergedIntoShopId: salesMergedIntoShopId ?? '',
  };
}

function shopToRow(id: string, input: ShopInput): (string | number)[] {
  return [
    id,
    input.shopName,
    input.commissionRate,
    input.membershipFee,
    input.closingDay,
    input.tel,
    input.address,
    input.contractStartedAt,
    input.managerInfo.name,
    input.managerInfo.tel,
    input.managerInfo.memo,
    input.memo,
    input.depositCycle,
    input.contractEndedAt,
    input.lastVisitedAt,
    input.salesMergedIntoShopId,
  ];
}

/**
 * まとめ先の指定が正しいかを確かめる（decisions/54）。まとめは1段だけにするため、
 * 自分自身・存在しない店舗・それ自体が他にまとめられている店舗は指定できない。
 * また、他の店舗のまとめ先になっている店舗は、自分を別の店舗にまとめられない。
 */
function assertValidMergeTarget(
  id: string,
  targetId: string,
  shops: Shop[],
): void {
  if (!targetId) return;
  if (targetId === id) {
    throw new Error('まとめ先に自分自身は指定できません。');
  }
  const target = shops.find((shop) => shop.id === targetId);
  if (!target) {
    throw new Error('まとめ先の店舗が見つかりません。');
  }
  if (target.salesMergedIntoShopId) {
    throw new Error(
      `「${target.shopName}」は他の店舗にまとめられているため、まとめ先にできません。`,
    );
  }
  if (shops.some((shop) => shop.salesMergedIntoShopId === id)) {
    throw new Error(
      'この店舗は他の店舗のまとめ先になっているため、別の店舗にまとめられません。',
    );
  }
}

/**
 * 店舗一覧を取得する。「Shops」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 */
export async function listShops(): Promise<Shop[]> {
  const rows = await getRange(DATA_RANGE);
  return rows.filter((row) => row.some((cell) => cell)).map(rowToShop);
}

/**
 * 店舗を新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createShop(input: ShopInput): Promise<Shop> {
  const id = crypto.randomUUID();
  assertValidMergeTarget(id, input.salesMergedIntoShopId, await listShops());
  await appendRow(DATA_RANGE, shopToRow(id, input));
  return { id, ...input };
}

/**
 * 店舗を更新する（全項目editable）。id が見つからない場合はエラーを投げる。
 * 他マスタ（Supplier等）と同様、全項目差し替え方式（decisions/20参照）。
 */
export async function updateShop(id: string, input: ShopInput): Promise<Shop> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定された店舗が見つかりません。');
  }
  assertValidMergeTarget(id, input.salesMergedIntoShopId, rows.map(rowToShop));
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:P${rowNumber}`, [
    shopToRow(id, input),
  ]);
  return { id, ...input };
}

/**
 * 店舗を削除する。この店舗を参照するSaleが存在する場合はエラーを投げる
 * （先にSale側を編集・削除してもらう。decisions/16参照）。
 */
export async function deleteShop(id: string): Promise<void> {
  const sales = await listSales();
  if (sales.some((sale) => sale.shopId === id)) {
    throw new Error(
      'この店舗を参照している売上記録があるため削除できません。先にその売上記録を編集・削除してください。',
    );
  }

  const shops = await listShops();
  const mergedShop = shops.find((shop) => shop.salesMergedIntoShopId === id);
  if (mergedShop) {
    throw new Error(
      `「${mergedShop.shopName}」がこの店舗を売上金額のまとめ先にしているため削除できません。先に「${mergedShop.shopName}」のまとめ先を外してください。`,
    );
  }
  const remaining = shops.filter((shop) => shop.id !== id);
  if (remaining.length === shops.length) {
    throw new Error('指定された店舗が見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:P${lastRow}`,
      remaining.map((shop) => shopToRow(shop.id, shop)),
    );
  }
}

/** ヘッダー行の存在確認・雛形取得に使う（疎通確認や初期セットアップの補助用）。 */
export async function getShopsHeader(): Promise<string[]> {
  const rows = await getRange(HEADER_RANGE);
  return rows[0] ?? [];
}
