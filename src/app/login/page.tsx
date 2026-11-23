import { redirect } from 'next/navigation';
import { auth, signIn, devLoginBypassEnabled } from '@/auth';
import { Button } from '@/components/ui/button';
import { demoMode } from '@/lib/demo-mode';
import { toSafeCallbackUrl } from '@/lib/safe-callback-url';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const { error, callbackUrl } = await searchParams;

  // すでにログイン済みなら、ログインフォームを見せずに元のページへ戻す
  const session = await auth();
  if (session?.user) {
    redirect(toSafeCallbackUrl(callbackUrl));
  }

  if (demoMode) {
    const demoLogin = async (formData: FormData) => {
      'use server';
      await signIn('demo', {
        role: formData.get('role'),
        redirectTo: toSafeCallbackUrl(callbackUrl),
      });
    };
    return (
      <div className='mx-auto mt-24 flex max-w-sm flex-col items-center gap-6 rounded-xl border border-gray-100 p-8 text-center shadow-sm'>
        <h1 className='text-lg font-semibold text-gray-900'>デモ版</h1>
        <p className='text-sm text-gray-500'>
          ハンドメイド作家さん向けの業務ダッシュボードのデモです。表示されているデータはすべて架空のものです。
        </p>
        <form action={demoLogin} className='flex w-full flex-col gap-3'>
          <Button type='submit' name='role' value='admin' className='w-full'>
            作家（管理者）として見る
          </Button>
          <Button type='submit' name='role' value='member' variant='outline' className='w-full'>
            サポートメンバーとして見る
          </Button>
        </form>
        <p className='text-xs text-gray-400'>
          閲覧専用のデモです。登録・編集のフォームは開けますが、保存はされません。
        </p>
      </div>
    );
  }

  return (
    <div className='mx-auto mt-24 flex max-w-sm flex-col items-center gap-6 rounded-xl border border-gray-100 p-8 text-center shadow-sm'>
      <h1 className='text-lg font-semibold text-gray-900'>ログイン</h1>
      <p className='text-sm text-gray-500'>
        このダッシュボードは登録済みメンバーのみ利用できます。
      </p>
      {error === 'AccessDenied' && (
        <p className='text-sm text-red-600'>
          このGoogleアカウントは登録されていません。管理者に確認してください。
        </p>
      )}
      <form
        action={async () => {
          'use server';
          await signIn('google', { redirectTo: toSafeCallbackUrl(callbackUrl) });
        }}
      >
        <Button type='submit'>Googleでログイン</Button>
      </form>

      {devLoginBypassEnabled && (
        <form
          action={async () => {
            'use server';
            await signIn('dev-bypass', { redirectTo: toSafeCallbackUrl(callbackUrl) });
          }}
          className='border-t border-gray-100 pt-6 w-full'
        >
          <p className='text-xs text-gray-400 mb-2'>
            開発環境限定（本番では表示されません）
          </p>
          <Button type='submit' variant='outline' className='w-full'>
            開発用：ログインをスキップ（管理者）
          </Button>
        </form>
      )}
    </div>
  );
}
