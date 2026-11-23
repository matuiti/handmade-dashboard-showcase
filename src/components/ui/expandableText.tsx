'use client';

import { useEffect, useRef, useState } from 'react';
import { RowActionButton } from '@/components/ui/rowActions';

// 保存済みの長文（メモ・タスク内容・アイデア本文など）を表示する共通部品（decisions/52）。
// 長い文章で行やパネルが縦に伸びすぎないよう指定行数で省略し、
// 実際に省略されているときだけ「続きを見る」でその場に全文を開く。もう一度押すと閉じる（decisions/12の規約）。
// 行数はTailwindがクラス名を静的に拾えるよう、使う値だけを対応表で持つ
const clampClass = {
  2: 'line-clamp-2',
  3: 'line-clamp-3',
} as const;

export default function ExpandableText({
  text,
  lines = 2,
  empty = '−',
  className,
}: {
  text: string;
  // 省略時に見せる行数。表のセルは2行、アイデア本文や詳細パネルのように文章そのものが主役の場所は3行
  lines?: keyof typeof clampClass;
  // 未入力のときの表示
  empty?: string;
  className?: string;
}) {
  const textRef = useRef<HTMLParagraphElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || isExpanded) return;
    const check = () => setIsClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    // 画面幅が変わると折り返し位置も変わるので、そのたびに省略されているかを判定し直す
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, isExpanded]);

  if (!text) return <>{empty}</>;

  return (
    <div className={className}>
      <p
        ref={textRef}
        className={`whitespace-pre-wrap break-words ${isExpanded ? '' : clampClass[lines]}`}
      >
        {text}
      </p>
      {(isClamped || isExpanded) && (
        <div className='mt-1 text-right'>
          <RowActionButton
            variant='edit'
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((v) => !v)}
          >
            {isExpanded ? '閉じる' : '続きを見る'}
          </RowActionButton>
        </div>
      )}
    </div>
  );
}
