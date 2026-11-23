import { auth, signOut } from '@/auth';
import { Button } from '@/components/ui/button';

const roleLabel: Record<'admin' | 'member', string> = {
  admin: '管理者',
  member: 'メンバー',
};

export const Login = async () => {
  const session = await auth();
  const user = session?.user;

  if (!user) return null;

  return (
    <div className='flex min-w-0 items-center gap-2 text-sm text-gray-600'>
      <span className='min-w-0 truncate'>
        {user.name}
        {user.role && (
          <span className='ml-1 text-xs text-gray-400'>
            （{roleLabel[user.role]}）
          </span>
        )}
      </span>
      <form
        className='shrink-0'
        action={async () => {
          'use server';
          await signOut();
        }}
      >
        <Button type='submit' variant='outline' size='sm'>
          ログアウト
        </Button>
      </form>
    </div>
  );
};
