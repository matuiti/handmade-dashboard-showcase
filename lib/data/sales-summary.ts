/**
 * TOP画面「売上」セクション向けの月次集計。
 *
 * Sale（売上履歴）とShop（店舗）を組み合わせ、対象月×店舗ごとに売上を集計する。
 * スプレッドシートへの読み書きは行わない読み取り専用の集計層のため、
 * sales-repository / shops-repository とは別ファイルに分けている。
 *
 * 作家ヒアリングを受け、原価・粗利・利益・商品特定済みカバー率の集計は廃止した
 * （Saleが商品と紐付かなくなったため、そもそも算出できない。
 * decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md 参照）。
 * 売上のみのシンプルな集計にしている。
 *
 * 2026/08/17〜：集計する「売上」は Sale.totalSales（手数料天引き前の報告額）ではなく、
 * 店舗の commissionRate で手数料を差し引いた後の手取り額（calcNetSalesAmount）に統一した
 * （decisions/40参照）。2026/10/01〜は諸経費（otherExpenses）も差し引く（decisions/54）。
 *
 * 2026/10/01〜：イベント（Event）で記録した売上も合算する（decisions/53）。
 * - 開催開始日（startDate）の月に計上する。売上金額が未記録（null）のイベントは含めない
 * - 販売手数料の概念がないため、売上金額から諸経費（出展料など）だけを差し引いて手取りとする
 *   （当初は差し引かない方針だったが、decisions/54でくつがえした）
 * - ショップ別の内訳（shops）では、個々のイベント名ではなく全イベントをまとめた
 *   「イベント」という1系列として並べる（イベントのたびに系列が増えないように）
 *
 * 2026/10/01〜：売上金額を他の店舗にまとめて入力する店舗（店舗B→店舗A）は、
 * まとめ先と1つの系列「店舗A＋店舗B」として集計する（decisions/54）。
 * 手数料率はまとめ先のものを使う。過去に店舗B単独で金額ありの記録があっても自動で合算される。
 */
import { listSales, type Sale } from './sales-repository';
import { listShops } from './shops-repository';
import { listEvents } from './events-repository';
import {
  calcEventNetSalesAmount,
  calcNetSalesAmount,
} from '../sales-commission';
import { EVENTS_SERIES_ID, EVENTS_SERIES_NAME } from '../event-sales-series';
import { resolveSalesSeriesShop, salesSeriesName } from '../merged-shop-sales';

export type ShopMonthlyBreakdown = {
  shopId: string; // まとめられた店舗はまとめ先のid。イベントの系列は EVENTS_SERIES_ID
  name: string;
  売上: number;
};

export type MonthlySalesSummary = {
  id: string; // 対象月（"YYYY-MM"）
  label: string; // 表示用ラベル（例: "2026/8"）
  year: number;
  month: number;
  売上: number; // 店舗＋イベントの合計
  店舗売上: number;
  イベント売上: number | null; // その月に売上を記録したイベントが無ければnull（0円の記録とは区別する）
  shops: ShopMonthlyBreakdown[]; // 店舗ごと＋（あれば）末尾に「イベント」
};

/**
 * 対象月×店舗ごとに売上を集計し、イベントの売上を合算する。
 * Sales・Eventsどちらのシートも空の場合は空配列を返す
 * （各list関数自体が未作成シートに対して空配列を返す仕様のため、ここでは特別扱いしない）。
 * 対象月の昇順（時系列順）で返す。
 */
export async function getMonthlySalesSummary(): Promise<
  MonthlySalesSummary[]
> {
  const [sales, shops, events] = await Promise.all([
    listSales(),
    listShops(),
    listEvents(),
  ]);
  const shopById = new Map(shops.map((shop) => [shop.id, shop]));
  const seriesShopOf = (shopId: string) =>
    resolveSalesSeriesShop(shopById.get(shopId), shops);
  const seriesIdOf = (shopId: string) => seriesShopOf(shopId)?.id ?? shopId;
  const seriesNameOf = (seriesId: string) => {
    const shop = shopById.get(seriesId);
    return shop ? salesSeriesName(shop, shops) : seriesId;
  };
  const netAmountOf = (sale: Sale) =>
    calcNetSalesAmount(
      sale.totalSales,
      seriesShopOf(sale.shopId)?.commissionRate ?? 0,
      sale.otherExpenses,
    );

  const salesByMonth = new Map<string, Sale[]>();
  for (const sale of sales) {
    if (!sale.targetMonth) continue;
    const rows = salesByMonth.get(sale.targetMonth) ?? [];
    rows.push(sale);
    salesByMonth.set(sale.targetMonth, rows);
  }

  // イベントの売上は開催開始日の月に計上する。開始日が読めないものは集計しようがないので除く
  const eventSalesByMonth = new Map<string, number>();
  for (const event of events) {
    const netAmount = calcEventNetSalesAmount(
      event.salesAmount,
      event.salesExpenses,
    );
    if (netAmount === null) continue;
    const targetMonth = event.startDate.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(targetMonth)) continue;
    eventSalesByMonth.set(
      targetMonth,
      (eventSalesByMonth.get(targetMonth) ?? 0) + netAmount,
    );
  }

  const months = Array.from(
    new Set([...salesByMonth.keys(), ...eventSalesByMonth.keys()]),
  ).sort();

  return months.map((targetMonth) => {
    const rows = salesByMonth.get(targetMonth) ?? [];
    const [yearStr, monthStr] = targetMonth.split('-');
    const year = Number(yearStr) || 0;
    const month = Number(monthStr) || 0;

    const rowsByShop = new Map<string, Sale[]>();
    for (const row of rows) {
      const seriesId = seriesIdOf(row.shopId);
      const shopRows = rowsByShop.get(seriesId) ?? [];
      shopRows.push(row);
      rowsByShop.set(seriesId, shopRows);
    }

    const shopBreakdowns: ShopMonthlyBreakdown[] = Array.from(
      rowsByShop.entries(),
    ).map(([shopId, shopRows]) => ({
      shopId,
      name: seriesNameOf(shopId),
      売上: shopRows.reduce((sum, row) => sum + netAmountOf(row), 0),
    }));

    const shopTotal = rows.reduce((sum, row) => sum + netAmountOf(row), 0);
    const eventTotal = eventSalesByMonth.get(targetMonth) ?? null;
    if (eventTotal !== null) {
      shopBreakdowns.push({
        shopId: EVENTS_SERIES_ID,
        name: EVENTS_SERIES_NAME,
        売上: eventTotal,
      });
    }

    return {
      id: targetMonth,
      label: `${year}/${month}`,
      year,
      month,
      売上: shopTotal + (eventTotal ?? 0),
      店舗売上: shopTotal,
      イベント売上: eventTotal,
      shops: shopBreakdowns,
    };
  });
}
