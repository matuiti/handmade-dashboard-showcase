/**
 * Sale.totalSales（店舗から報告された、販売手数料・諸経費が引かれる前の金額）から、
 * 手数料と諸経費を差し引いた後の金額（手取り額）を計算する。
 *
 * 2026/08/17の作家フィードバックを受け、アプリ内で「売上金額」として表示する値は
 * この手取り額に統一した（decisions/40参照）。円未満は四捨五入する。
 * 2026/10/01〜：手数料に加えて諸経費（otherExpenses）も差し引く（decisions/54）。
 */
export function calcNetSalesAmount(
  totalSales: number,
  commissionRate: number,
  otherExpenses: number = 0,
): number {
  return Math.round(totalSales * (1 - commissionRate / 100)) - otherExpenses;
}

/**
 * イベントの売上金額から諸経費（出展料など）を差し引いた手取り額（decisions/54）。
 * 販売手数料の概念はない。諸経費が空欄（null）なら0扱い。
 * 売上金額が未記録（null）ならnullを返す（集計に含めない・「未記録」と表示する）。
 */
export function calcEventNetSalesAmount(
  salesAmount: number | null,
  salesExpenses: number | null,
): number | null {
  if (salesAmount === null) return null;
  return salesAmount - (salesExpenses ?? 0);
}
