/**
 * Googleスプレッドシートとの接続を一手に引き受ける層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   スプレッドシートのデータにアクセスする（直接 googleapis を呼ばない）。
 * - 将来的に別DB（Supabase等）へ移行する場合も、直す場所はこのファイルに閉じる。
 *
 * 認証方式: サービスアカウント（ユーザーごとのログイン不要。
 * 詳細は decisions/xx-service-account-vs-oauth.md 参照）。
 *
 * デモ環境（DEMO_MODE=true）では、各関数がGoogleに接続せず lib/data/demo/memory-sheets.ts の
 * メモリ上の架空データを読み書きする。
 */
import { google, sheets_v4 } from 'googleapis';
import { demoMode } from '@/lib/demo-mode';
import { createMemorySheets } from './demo/memory-sheets';
import { createSeedSheets } from './demo/seed';

const memorySheets = createMemorySheets(
  createSeedSheets,
  'デモ用データ（メモリ上）',
);

let cachedClient: sheets_v4.Sheets | null = null;

/**
 * 認証済みの Sheets API クライアントを取得する（初回のみ生成し、以降は使い回す）。
 */
function getSheetsClient(): sheets_v4.Sheets {
  if (cachedClient) return cachedClient;

  const clientEmail = process.env.GOOGLE_SHEETS_CLIENT_EMAIL;
  // .env の中で改行が \n という文字列として保存されるため、実際の改行に戻す
  const privateKey = process.env.GOOGLE_SHEETS_PRIVATE_KEY?.replace(
    /\\n/g,
    '\n',
  );

  if (!clientEmail || !privateKey) {
    throw new Error(
      '環境変数 GOOGLE_SHEETS_CLIENT_EMAIL / GOOGLE_SHEETS_PRIVATE_KEY が設定されていません。.env.local を確認してください。',
    );
  }

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  cachedClient = google.sheets({ version: 'v4', auth });
  return cachedClient;
}

function getSpreadsheetId(): string {
  const id = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  if (!id) {
    throw new Error(
      '環境変数 GOOGLE_SHEETS_SPREADSHEET_ID が設定されていません。.env.local を確認してください。',
    );
  }
  return id;
}

/**
 * 指定した範囲（例: 'Sales!A1:H100'）の値を2次元配列として取得する。
 * 1行目はヘッダー行として扱う想定（呼び出し側で除外・マッピングする）。
 *
 * シート自体がまだ作成されていない場合、Sheets APIは「範囲を解析できない」という
 * エラーを返す（シートは存在するがヘッダーしかない場合は正常に空配列が返る）。
 * 各リポジトリのドキュメントコメントで謳っている「シート未作成時は空配列を返す」を
 * 実際に成立させるため、ここでそのエラーだけを捕捉して空配列にフォールバックする。
 */
export async function getRange(range: string): Promise<string[][]> {
  if (demoMode) return memorySheets.getRange(range);
  const sheets = getSheetsClient();
  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: getSpreadsheetId(),
      range,
    });
    return (res.data.values as string[][]) ?? [];
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('Unable to parse range')
    ) {
      return [];
    }
    throw error;
  }
}

/**
 * 指定した範囲に行を追記する（末尾に追加）。
 */
export async function appendRow(
  range: string,
  row: (string | number)[],
): Promise<void> {
  if (demoMode) return memorySheets.appendRow(range, row);
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.append({
    spreadsheetId: getSpreadsheetId(),
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [row] },
  });
}

/**
 * 指定した範囲の値を上書きする（既存の値がある場所はそのまま置き換わる）。
 * 1行だけの更新や、洗い替え（一度clearしてから書き込む）に使う。
 */
export async function setRange(
  range: string,
  values: (string | number)[][],
): Promise<void> {
  if (demoMode) return memorySheets.setRange(range, values);
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.update({
    spreadsheetId: getSpreadsheetId(),
    range,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values },
  });
}

/**
 * 指定した範囲の値を空にする（セルの書式は変更しない）。
 * 洗い替え（全削除→再登録）の削除フェーズで使う。
 */
export async function clearRange(range: string): Promise<void> {
  if (demoMode) return memorySheets.clearRange(range);
  const sheets = getSheetsClient();
  await sheets.spreadsheets.values.clear({
    spreadsheetId: getSpreadsheetId(),
    range,
  });
}

/**
 * 指定したシートが無ければ作成し、1行目にヘッダーを書き込む（既にあれば何もしない）。
 * 本番運用では作家（admin）にスプレッドシートを直接触らせない方針（decisions/14）のため、
 * 後から追加したシートは手作業ではなくアプリ側で用意する。書き込み系の処理の前に呼ぶ。
 */
export async function ensureSheet(
  sheetName: string,
  headers: string[],
): Promise<void> {
  if (demoMode) return memorySheets.ensureSheet(sheetName, headers);
  const { sheetNames } = await getSpreadsheetMeta();
  if (sheetNames.includes(sheetName)) return;

  const sheets = getSheetsClient();
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: getSpreadsheetId(),
    requestBody: {
      requests: [{ addSheet: { properties: { title: sheetName } } }],
    },
  });
  await setRange(`${sheetName}!A1`, [headers]);
}

/**
 * 接続確認用：スプレッドシートのタイトルとシート名一覧を取得する。
 * サービスアカウントの権限・環境変数が正しいかどうかの疎通確認に使う。
 */
export async function getSpreadsheetMeta(): Promise<{
  title: string;
  sheetNames: string[];
}> {
  if (demoMode) return memorySheets.getSpreadsheetMeta();
  const sheets = getSheetsClient();
  const res = await sheets.spreadsheets.get({
    spreadsheetId: getSpreadsheetId(),
  });
  return {
    title: res.data.properties?.title ?? '(タイトル不明)',
    sheetNames: (res.data.sheets ?? []).map(
      (s) => s.properties?.title ?? '(無題)',
    ),
  };
}
