'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const POPOVER_WIDTH = 224; // w-56
const VIEWPORT_MARGIN = 8;

// クリックで説明を開閉する「?」アイコン（アプリ全体の共通部品。decisions/49）。
// - ホバー前提だとモバイルで操作できないため、クリック（タップ）で開閉する。外側クリック・Esc・スクロールで閉じる
// - 吹き出しはbody直下にportalで出し、表見出し（横スクロール・sticky）や画面端で見切れないよう位置を補正する
// - フォームの<label>内に置いても入力欄のラベルを奪わないよう、<button>ではなくrole='button'の<span>にしている
//   （<label>は最初のラベル付け可能な子要素＝<button>を対象にしてしまうため）
export default function HelpButton({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
  } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxLeft = window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN;
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, maxLeft));
    // 画面の下の方にあるときは、見切れないよう上側に出す
    setPos(
      rect.bottom > window.innerHeight * 0.6
        ? { bottom: window.innerHeight - rect.top + 8, left }
        : { top: rect.bottom + 8, left },
    );

    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    // 表の横スクロールなど、どこかがスクロールしたら位置がずれるので閉じる
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = (e: React.SyntheticEvent) => {
    // <label>内に置かれたときに入力欄へフォーカスが移らないようにする
    e.preventDefault();
    e.stopPropagation();
    setOpen((o) => !o);
  };

  return (
    <span className='relative inline-flex align-middle'>
      <span
        ref={triggerRef}
        role='button'
        tabIndex={0}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') toggle(e);
        }}
        aria-label='説明を表示'
        aria-expanded={open}
        className={`w-4 h-4 rounded-full border text-[10px] font-bold flex items-center justify-center cursor-pointer select-none transition-colors normal-case ${
          open
            ? 'bg-gray-700 border-gray-700 text-white'
            : 'border-gray-300 text-gray-400 hover:bg-gray-100 hover:text-gray-600'
        }`}
      >
        ?
      </span>
      {open &&
        pos &&
        createPortal(
          <>
            {/* 外側クリックで閉じるための透明オーバーレイ */}
            <span
              className='fixed inset-0 z-40 cursor-default'
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <span
              role='tooltip'
              style={{ ...pos, width: POPOVER_WIDTH }}
              onClick={(e) => e.stopPropagation()}
              className='fixed z-50 whitespace-normal bg-gray-800 text-white text-xs leading-relaxed rounded-lg px-3 py-2.5 shadow-xl font-normal normal-case tracking-normal text-left'
            >
              {text}
            </span>
          </>,
          document.body,
        )}
    </span>
  );
}
