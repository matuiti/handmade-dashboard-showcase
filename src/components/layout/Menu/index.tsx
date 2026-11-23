'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu as MenuIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { NAV_ITEMS, isNavItemActive } from '@/components/layout/nav-items';
import { useRole } from '@/lib/auth/role-context';

export const Menu = () => {
  const pathname = usePathname();
  const { isAdmin } = useRole();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <div className='shrink-0 lg:hidden'>
      <Sheet>
        <SheetTrigger
          render={
            <Button variant='ghost' size='icon' aria-label='メニューを開く' />
          }
        >
          <MenuIcon />
        </SheetTrigger>
        <SheetContent side='right'>
          <SheetHeader>
            <SheetTitle>メニュー</SheetTitle>
          </SheetHeader>
          <nav className='flex flex-col gap-1 px-2'>
            {visibleNavItems.map(({ href, label, icon: Icon }) => {
              const active = isNavItemActive(pathname, href);
              return (
                <SheetClose
                  key={href}
                  nativeButton={false}
                  render={
                    <Link
                      href={href}
                      className={cn(
                        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-accent text-accent-foreground shadow-sm ring-2 ring-white'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                      )}
                    />
                  }
                >
                  <Icon className='size-4' />
                  {label}
                </SheetClose>
              );
            })}
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
};
