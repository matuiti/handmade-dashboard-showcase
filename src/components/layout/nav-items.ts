import {
  LayoutDashboard,
  Store,
  Receipt,
  Truck,
  ShoppingBag,
  Users,
  Boxes,
  CalendarDays,
  ListTodo,
  Lightbulb,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  // trueの場合、管理者にのみナビ上に表示する（decisions/16参照。
  // 実際のアクセス制御はAPI側のrequireAdminが担い、これはあくまで見た目の制御）
  adminOnly?: boolean;
  // ナビを2段組みにする際の振り分け。primary=使用頻度の高いTOP〜イベント、
  // secondary=それ以外（decisions/37参照）
  group: 'primary' | 'secondary';
  // trueの場合、アプリ外部へのリンクとして見た目を区別する（在庫チェックアプリのみ）
  external?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'TOP', icon: LayoutDashboard, group: 'primary' },
  { href: '/shops', label: '店舗', icon: Store, group: 'primary' },
  { href: '/sales', label: '売上', icon: Receipt, group: 'primary' },
  { href: '/suppliers', label: '仕入れ先', icon: Truck, group: 'primary' },
  { href: '/items', label: '商品', icon: ShoppingBag, group: 'primary' },
  { href: '/events', label: 'イベント', icon: CalendarDays, group: 'primary' },
  { href: '/tasks', label: 'タスク', icon: ListTodo, group: 'secondary' },
  { href: '/ideas', label: 'アイデア', icon: Lightbulb, group: 'secondary' },
  {
    href: '/users',
    label: 'ユーザー管理',
    icon: Users,
    adminOnly: true,
    group: 'secondary',
  },
  // 姉妹アプリ「在庫チェックアプリ」への外部リンク（decisions/33参照）。
  // next/linkは外部URLでも自動でフルページ遷移してくれるため、他項目と同じ書き方でよい。
  ...(process.env.NEXT_PUBLIC_INVENTORY_APP_URL
    ? [
        {
          href: process.env.NEXT_PUBLIC_INVENTORY_APP_URL,
          label: '在庫チェックアプリ',
          icon: Boxes,
          group: 'secondary' as const,
          external: true,
        },
      ]
    : []),
];

export const isNavItemActive = (pathname: string, href: string): boolean => {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
};
