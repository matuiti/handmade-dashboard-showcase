'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_ITEMS, isNavItemActive, type NavItem } from '@/components/layout/nav-items';
import { useRole } from '@/lib/auth/role-context';

const NavLink = ({ href, label, icon: Icon, external, active }: NavItem & { active: boolean }) => (
  <Link
    href={href}
    className={cn(
      'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
      external
        ? 'border border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground'
        : active
          ? 'bg-accent text-accent-foreground shadow-sm ring-2 ring-white'
          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    )}
  >
    <Icon className='size-4' />
    {label}
    {external && <ExternalLink className='size-3 opacity-60' />}
  </Link>
);

export const Nav = () => {
  const pathname = usePathname();
  const { isAdmin } = useRole();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  // 項目数が増えて1行に収まらなくなったため、使用頻度で2段組みに分ける
  // （TOP〜イベント＝primary、それ以外＝secondary。nav-items.ts参照）
  const primaryItems = visibleNavItems.filter((item) => item.group === 'primary');
  const secondaryItems = visibleNavItems.filter((item) => item.group === 'secondary');

  return (
    <nav className='hidden lg:flex flex-col gap-1'>
      <div className='flex flex-wrap items-center gap-1'>
        {primaryItems.map((item) => (
          <NavLink key={item.href} {...item} active={isNavItemActive(pathname, item.href)} />
        ))}
      </div>
      <div className='flex flex-wrap items-center gap-1'>
        {secondaryItems.map((item) => (
          <NavLink key={item.href} {...item} active={isNavItemActive(pathname, item.href)} />
        ))}
      </div>
    </nav>
  );
};
