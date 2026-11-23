/**
 * Google Driveへの画像アップロードを一手に引き受ける層。
 *
 * 設計方針（sheets-client.ts と同様、decisions/03参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Driveにアクセスする（直接 googleapis を呼ばない）。
 *
 * 認証方式: サービスアカウントではなくOAuth（decisions/23で判明した制約への対応）。
 * サービスアカウントには保存容量（クォータ）がなく、共有ドライブ（Google Workspace限定）か
 * ドメイン全体委任（同じく限定）がないと新規ファイルを作成できないため、個人の無料Googleアカウント
 * では使えなかった。代わりに、ログイン機能と同じOAuthクライアント（AUTH_GOOGLE_ID/SECRET）で
 * 開発者本人が一度だけ認可し、発行されたrefresh tokenを使って本人のDrive容量にアップロードする
 * （認可フローは src/app/api/drive-auth/ を参照。一度きりの手作業）。
 *
 * デモ環境（DEMO_MODE=true）ではDriveに接続しない。アップロードはエラーで断り、削除は何もしない。
 */
import { Readable } from 'stream';
import { google, drive_v3 } from 'googleapis';
import { demoMode } from '@/lib/demo-mode';

let cachedClient: drive_v3.Drive | null = null;

function getDriveClient(): drive_v3.Drive {
  if (cachedClient) return cachedClient;

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error(
      '環境変数 AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET / GOOGLE_DRIVE_REFRESH_TOKEN が設定されていません。/api/drive-auth/start から一度だけ認可してください。',
    );
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  cachedClient = google.drive({ version: 'v3', auth: oauth2Client });
  return cachedClient;
}

function getFolderId(): string {
  const id = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!id) {
    throw new Error(
      '環境変数 GOOGLE_DRIVE_FOLDER_ID が設定されていません。.env.local を確認してください。',
    );
  }
  return id;
}

const MAX_THUMBNAIL_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/**
 * 画像ファイルをGoogle Driveの共有フォルダにアップロードし、
 * ブラウザの<img>タグで直接表示できる公開URLを返す。
 *
 * アップロード後、ファイルを「リンクを知っている全員が閲覧可」に変更する
 * （フォルダ共有だけではアプリ外から直接画像を表示できないため）。
 * 商品写真という性質上、公開してよい前提としている。
 */
export async function uploadThumbnail(
  fileName: string,
  mimeType: string,
  buffer: Buffer,
): Promise<string> {
  if (demoMode) {
    throw new Error(
      'デモ環境では画像をアップロードできません。画像を選ばずに保存してください。',
    );
  }
  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    throw new Error(
      '画像ファイル（png / jpeg / webp / gif）のみアップロードできます。',
    );
  }
  if (buffer.byteLength > MAX_THUMBNAIL_BYTES) {
    throw new Error('画像サイズは5MB以下にしてください。');
  }

  const drive = getDriveClient();

  const res = await drive.files.create({
    requestBody: {
      name: fileName,
      parents: [getFolderId()],
    },
    media: {
      mimeType,
      body: Readable.from(buffer),
    },
    fields: 'id',
  });

  const fileId = res.data.id;
  if (!fileId) {
    throw new Error('Google Driveへのアップロードに失敗しました。');
  }

  await drive.permissions.create({
    fileId,
    requestBody: { role: 'reader', type: 'anyone' },
  });

  return `https://lh3.googleusercontent.com/d/${fileId}`;
}

function extractFileIdFromThumbnailUrl(url: string): string | null {
  const match = url.match(/\/d\/([^/]+)/);
  return match ? match[1] : null;
}

/**
 * サムネイルの差し替え・削除時に、不要になった古いファイルをDrive側からも削除する
 * （decisions/25参照。削除しないと孤児化した公開ファイルが残り続けるため）。
 *
 * ベストエフォート処理として扱う: 既に手動で消されている等の理由で失敗しても、
 * 呼び出し元（商品の更新・削除）自体は失敗させたくないため、ここで例外を握りつぶし
 * 警告ログのみ出す。
 */
export async function deleteThumbnail(url: string): Promise<void> {
  if (demoMode) return;
  const fileId = extractFileIdFromThumbnailUrl(url);
  if (!fileId) return;

  try {
    const drive = getDriveClient();
    await drive.files.delete({ fileId });
  } catch (error) {
    console.warn(
      `[drive-client] 古いサムネイル画像の削除に失敗しました（fileId=${fileId}）:`,
      error,
    );
  }
}
