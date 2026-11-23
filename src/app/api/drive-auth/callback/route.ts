import { NextRequest, NextResponse } from 'next/server';
import { google } from 'googleapis';
import { requireAdmin } from '@/lib/auth/require-admin';
import { requireDriveAuthSetupEnabled } from '@/lib/auth/require-drive-auth-setup-enabled';

/**
 * /api/drive-auth/start からのリダイレクト先。認可コードをrefresh tokenに交換して
 * 画面に表示するだけの、一度きりの手作業用エンドポイント（decisions/23参照）。
 * 表示されたrefresh tokenは .env.local の GOOGLE_DRIVE_REFRESH_TOKEN に貼り付けて使う。
 * /start と同様、ENABLE_DRIVE_AUTH_SETUP=true のときだけ動く（decisions/25・26参照）。
 */
export async function GET(request: NextRequest) {
  const setupDisabled = requireDriveAuthSetupEnabled();
  if (setupDisabled) return setupDisabled;

  const denied = await requireAdmin();
  if (denied) return denied;

  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  const code = request.nextUrl.searchParams.get('code');

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { ok: false, message: '環境変数 AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET が設定されていません。' },
      { status: 500 },
    );
  }
  if (!code) {
    return NextResponse.json(
      { ok: false, message: '認可コードが見つかりません。/api/drive-auth/start からやり直してください。' },
      { status: 400 },
    );
  }

  const redirectUri = new URL('/api/drive-auth/callback', request.url).toString();
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);

  try {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.refresh_token) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'refresh tokenが発行されませんでした。既に一度認可済みだと再発行されないことがあります。Googleアカウントの設定からこのアプリのアクセス権を一度取り消してから、/api/drive-auth/start をやり直してください。',
        },
        { status: 400 },
      );
    }
    return NextResponse.json({
      ok: true,
      message:
        'この refresh_token を .env.local の GOOGLE_DRIVE_REFRESH_TOKEN に貼り付けて、devサーバーを再起動してください。',
      refresh_token: tokens.refresh_token,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : '不明なエラー',
      },
      { status: 500 },
    );
  }
}
