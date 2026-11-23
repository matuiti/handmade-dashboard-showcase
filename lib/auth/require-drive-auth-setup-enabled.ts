import { NextResponse } from 'next/server';
import { demoMode } from '@/lib/demo-mode';

/**
 * Drive OAuthの一度きりの認可用エンドポイント（/api/drive-auth/start・/callback）専用のガード。
 * 初回セットアップ完了後は塞ぐ方針（decisions/25・26参照）。専用アカウントへの切り替えや
 * 本番移行時の作家アカウントでの同意など、再度実行が必要になったときだけ
 * 環境変数 ENABLE_DRIVE_AUTH_SETUP=true を一時的に設定して使う。作業後は必ず外すこと。
 */
export function requireDriveAuthSetupEnabled(): NextResponse | null {
  // デモ環境ではDriveを使わないため、設定にかかわらず常に塞ぐ
  if (demoMode || process.env.ENABLE_DRIVE_AUTH_SETUP !== 'true') {
    return NextResponse.json(
      {
        ok: false,
        message:
          'このエンドポイントは現在無効化されています。再度有効化する場合は ENABLE_DRIVE_AUTH_SETUP=true を一時的に設定してください（decisions/26参照）。',
      },
      { status: 404 },
    );
  }
  return null;
}
