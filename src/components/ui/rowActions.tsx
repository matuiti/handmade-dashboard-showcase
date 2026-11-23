'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';

// 一覧の行ごとの「編集」「削除」ボタン（アプリ全体の共通部品。decisions/50）。
// 文字リンク風だと押せることが分かりにくく、編集と削除も近すぎて押し間違えやすかったため、
// 枠付きのボタンにして間隔を広げた。削除は赤枠にして編集と区別する。

const baseClass =
  'inline-flex items-center justify-center rounded-md border bg-white px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

const variantClass = {
  edit: 'border-ocean-300 text-ocean-700 hover:bg-ocean-50',
  delete: 'border-red-300 text-red-600 hover:bg-red-50',
} as const;

type RowActionButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type' | 'className'
> & {
  variant: keyof typeof variantClass;
};

export function RowActionButton({ variant, ...props }: RowActionButtonProps) {
  return (
    <button
      type='button'
      className={`${baseClass} ${variantClass[variant]}`}
      {...props}
    />
  );
}

// 編集・削除ボタンを並べる入れ物。押し間違えないよう間隔を広めに取る
export function RowActions({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex items-center gap-4 ${className ?? ''}`}>
      {children}
    </div>
  );
}
