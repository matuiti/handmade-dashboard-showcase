/**
 * 日本時間（JST）での「今日」「今月」と、"YYYY-MM-DD" 形式の日付文字列の計算。
 *
 * `new Date().toISOString()` は常に UTC なので、そのまま日付を切り出すと日本時間の
 * 0〜9時前は前日になる（毎月1日の朝9時前に売上入力の対象月の初期値が先月になる等）。
 * また `new Date('YYYY-MM-DD')` は UTC の0時（＝日本時間9時）として解釈されるため、
 * 現在時刻と比べると日本時間0〜9時前の判定がずれる。日付は文字列のまま扱い、
 * 「今日」だけをこのファイルの関数で日本時間から出す。
 *
 * 日本には夏時間がないので、UTC に9時間足せば日本時間の暦日になる（タイムゾーン
 * データに頼らないため、ブラウザ・サーバーどちらで動いても結果が同じ）。
 */

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 日本時間での今日の日付（"YYYY-MM-DD"）。 */
export function todayInJst(now: Date = new Date()): string {
  return new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);
}

/** 日本時間での今月（"YYYY-MM"）。 */
export function currentMonthInJst(now: Date = new Date()): string {
  return todayInJst(now).slice(0, 7);
}

/**
 * "2026-10-20"・"2026/10/20"・"2026-9-1" などを "YYYY-MM-DD" にそろえる。
 * スプレッドシートを手で直すと区切りや0埋めが変わることがあるため。
 * 日付として読めない場合は空文字を返す。
 */
export function normalizeDateStr(value: string): string {
  const match = value.trim().match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (!match) return '';
  const [, year, month, day] = match;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

function toUtcMs(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

function fromUtcMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** from から to まで何日あるか（to が過去なら負の値）。どちらも "YYYY-MM-DD"。 */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

/**
 * start から end まで（両端を含む）の日付を "YYYY-MM-DD" で並べる。
 * end が start より前なら空配列。入力ミスで期間が極端に長くても固まらないよう
 * maxDays 日で打ち切る。
 */
export function datesInRange(start: string, end: string, maxDays = 370): string[] {
  const startMs = toUtcMs(start);
  const endMs = toUtcMs(end);
  const dates: string[] = [];
  for (let ms = startMs; ms <= endMs && dates.length < maxDays; ms += DAY_MS) {
    dates.push(fromUtcMs(ms));
  }
  return dates;
}
