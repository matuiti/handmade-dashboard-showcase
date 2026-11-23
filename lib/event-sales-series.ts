/**
 * TOP売上集計で、全イベントの売上をまとめた系列を表すid・表示名（decisions/53）。
 * 集計層（lib/data/sales-summary.ts）と画面（SalesSection）の両方から使うため、
 * スプレッドシート接続を含まない独立したファイルに置いている。
 */
export const EVENTS_SERIES_ID = '__events__';
export const EVENTS_SERIES_NAME = 'イベント';
