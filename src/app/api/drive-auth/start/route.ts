import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { requireAdmin } from '@/lib/auth/require-admin';
import { requireDriveAuthSetupEnabled } from '@/lib/auth/require-drive-auth-setup-enabled';

/**
 * 商品サムネイル画像のGoogle Driveアップロード用に、開発者本人のDrive容量への
 * アップロードを一度だけ認可するための入口。/api/drive-auth/callback とセットで使う。
 * サービスアカウントには保存容量がなく使えないための代替（decisions/23参照）。
 *
 * 使い方: ENABLE_DRIVE_AUTH_SETUP=true を一時的に設定したうえで、管理者としてログインした
 * 状態でブラウザから /api/drive-auth/start を開くとGoogleの同意画面にリダイレクトされる。
 * 同意後、callbackでrefresh tokenが表示されるのでそれを .env.local の
 * GOOGLE_DRIVE_REFRESH_TOKEN に貼り付ける（一度きりの手作業）。初期セットアップ後は
 * ENABLE_DRIVE_AUTH_SETUP を外して塞いでおくこと（decisions/25・26参照）。
 */
export async function GET(request: NextRequest) {
  const setupDisabled = requireDriveAuthSetupEnabled();
  if (setupDisabled) return setupDisabled;

  const denied = await requireAdmin();
  if (denied) return denied;

  const clientId = process.env.AUTH_GOOGLE_ID;
  if (!clientId) {
    return NextResponse.json(
      { ok: false, message: '環境変数 AUTH_GOOGLE_ID が設定されていません。' },
      { status: 500 },
    );
  }

  const redirectUri = new URL('/api/drive-auth/callback', request.url).toString();
  const oauth2Client = new google.auth.OAuth2(clientId, undefined, redirectUri);

  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // 毎回refresh tokenを発行させるため必須
    scope: ['https://www.googleapis.com/auth/drive'],
  });

  return NextResponse.redirect(url);
}
