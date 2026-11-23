import type { Metadata } from 'next';
import { Geist, Geist_Mono, Zen_Maru_Gothic } from 'next/font/google';
import { auth } from '@/auth';
import { Header } from '@/components/layout/Header';
import { RolePreviewToggle } from '@/components/layout/RolePreviewToggle';
import { RoleProvider } from '@/lib/auth/role-context';
import { demoMode } from '@/lib/demo-mode';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

// 見出し用の丸みのある日本語フォント（docs/design-direction.md）。日本語グリフは分割配信されるため
// 事前読み込みはしない
const zenMaruGothic = Zen_Maru_Gothic({
  variable: '--font-zen-maru',
  weight: ['500', '700'],
  subsets: ['latin'],
  preload: false,
});

export const metadata: Metadata = {
  title: '作業管理ダッシュボード',
  description: 'ハンドメイド作家向け：タスク・イベント・売上・商品などをまとめて管理するダッシュボード',
  // iPhoneの「ホーム画面に追加」で付くアイコン下の名前（docs/decisions/48）
  appleWebApp: { title: 'ダッシュボード' },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  // 開発・レビュー期間限定の表示ロールプレビュー切替。本番では未設定のままにして無効化する
  const previewEnabled = process.env.ENABLE_ROLE_PREVIEW === 'true';

  return (
    <html
      lang='ja'
      className={`${geistSans.variable} ${geistMono.variable} ${zenMaruGothic.variable} h-full antialiased`}
    >
      <body className='min-h-full w-full flex flex-col m-0'>
        <RoleProvider
          actualRole={session?.user?.role}
          previewEnabled={previewEnabled}
          currentUserEmail={session?.user?.email ?? undefined}
        >
          <div className='bg-pastel-cream w-full mb-8 border-b-2 border-white'>
            <div className='max-w-300 mx-auto px-[1em] lg:px-[2em] py-1 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-sm'>
              <span>
                {demoMode
                  ? 'デモ版：作業管理ダッシュボード（データはすべて架空です）'
                  : 'お試し版：作業管理ダッシュボード'}
              </span>
              <div className='self-end sm:self-auto'>
                <RolePreviewToggle />
              </div>
            </div>
          </div>
          <Header />
          <main className='w-full max-w-300 mx-auto space-y-[5em] px-[1em] lg:px-[2em] py-[2em] lg:py-[4em]'>
            {children}
          </main>
        </RoleProvider>
      </body>
    </html>
  );
}
