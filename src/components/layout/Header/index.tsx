import { Login } from '@/components/layout/Login';
import { Menu } from '@/components/layout/Menu';
import { Nav } from '@/components/layout/Nav';

export const Header = () => {
  return (
    <header className='w-full max-w-300 mx-auto px-[1em] lg:px-[2em] flex items-center justify-between gap-4'>
      <div className='min-w-0 flex-1'>
        <Nav />
      </div>
      {/* スマホ幅でユーザー名が長いと画面からはみ出すため、右側も縮められるようにし、名前を省略表示にする（Login側） */}
      <div className='flex min-w-0 items-center gap-4 self-start'>
        <Login />
        <Menu />
      </div>
    </header>
  );
};
