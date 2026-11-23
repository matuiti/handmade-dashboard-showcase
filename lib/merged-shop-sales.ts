/**
 * 「売上金額を他の店舗にまとめて入力する」店舗（例：店舗B→店舗A）の扱い（decisions/54）。
 * 集計層（lib/data/sales-summary.ts）と画面（/sales・/shops）の両方から使うため、
 * スプレッドシート接続を含まない独立したファイルに置いている。
 */
type MergeableShop = {
  id: string;
  shopName: string;
  salesMergedIntoShopId: string;
};

/**
 * 売上金額のまとめ先の店舗を返す。まとめ先が未設定、または見つからない場合はnull。
 * まとめは1段だけ（shops-repositoryで検証）のため、まとめ先のさらに先はたどらない。
 */
export function findMergeTargetShop<T extends MergeableShop>(
  shop: T | undefined,
  shops: T[],
): T | null {
  if (!shop?.salesMergedIntoShopId) return null;
  return shops.find((s) => s.id === shop.salesMergedIntoShopId) ?? null;
}

/**
 * 売上を集計する系列の代表となる店舗（まとめ先があればまとめ先、なければ自分自身）。
 */
export function resolveSalesSeriesShop<T extends MergeableShop>(
  shop: T | undefined,
  shops: T[],
): T | undefined {
  return findMergeTargetShop(shop, shops) ?? shop;
}

/**
 * TOPで表示する系列名。まとめられている店舗があれば「店舗A＋店舗B」のように
 * まとめ先の店名に「＋」でつなぐ（並びは店舗一覧の順）。
 */
export function salesSeriesName<T extends MergeableShop>(
  seriesShop: T,
  shops: T[],
): string {
  const mergedNames = shops
    .filter((s) => s.salesMergedIntoShopId === seriesShop.id)
    .map((s) => s.shopName);
  return [seriesShop.shopName, ...mergedNames].join('＋');
}
