'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

// TOPのタスク・アイデアの1行（decisions/52）。ふだんは1行で省略して一覧性を保ち、
// 行をタップするとその場で全文（タスクならタスク内容も）を開き、もう一度タップで閉じる（decisions/12の規約）。
// TOPは「見るだけ」の方針（decisions/02）なので、開いても編集の導線は出さない。
export default function ExpandableRow({
  title,
  detail,
  titleClassName,
  right,
}: {
  title: string;
  // 開いたときだけタイトルの下に出す文章（未入力なら出さない）
  detail?: string;
  titleClassName?: string;
  // 担当者・ステータスなどのバッジ
  right: ReactNode;
}) {
  const titleRef = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isTruncated, setIsTruncated] = useState(false);

  useEffect(() => {
    const el = titleRef.current;
    if (!el || isExpanded) return;
    const check = () => setIsTruncated(el.scrollWidth > el.clientWidth + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [title, isExpanded]);

  const canExpand = isTruncated || Boolean(detail) || isExpanded;

  const content = (
    <>
      <div
        className={`flex justify-between gap-3 ${isExpanded ? 'items-start' : 'items-center'}`}
      >
        <p
          ref={titleRef}
          className={`min-w-0 flex-1 text-sm ${titleClassName ?? ''} ${
            isExpanded ? 'whitespace-pre-wrap break-words' : 'truncate'
          }`}
        >
          {title}
        </p>
        <div className='flex shrink-0 items-center gap-2'>
          {right}
          {canExpand && (
            <ChevronDown
              aria-hidden
              className={`size-4 text-gray-400 transition-transform ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          )}
        </div>
      </div>
      {/* バッジの下に回り込ませて行の横幅いっぱいに出す（スマホで細い列に押し込まれて縦長にならないように） */}
      {isExpanded && detail && (
        <p className='mt-1.5 whitespace-pre-wrap break-words text-xs text-gray-600'>
          {detail}
        </p>
      )}
    </>
  );

  const rowClass = 'block w-full px-4 py-3.5 text-left';

  // 開けるかどうかで要素の種類を切り替えると中身が作り直されて省略判定の監視が外れるため、
  // 常にボタンにして、開けない行は無効化しておく
  return (
    <button
      type='button'
      aria-expanded={canExpand ? isExpanded : undefined}
      disabled={!canExpand}
      onClick={() => setIsExpanded((v) => !v)}
      className={`${rowClass} enabled:hover:bg-gray-50/70 transition-colors`}
    >
      {content}
    </button>
  );
}
