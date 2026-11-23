'use client';

import { useEffect, useRef, type ReactNode } from 'react';

// 一覧表の横・縦スクロール枠（decisions/50）。
// 右端に固定した「操作」列の下に、まだ隠れている列があるかを data-more-right 属性で示す。
// 操作列の影（actionColumnShadowClass）はこの属性が付いている間だけ出るので、
// 「右にまだ続きがある＝横スクロールできる」ことが分かり、右端までスクロールすると影が消える。
export default function TableScroll({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      // 小数ピクセルの誤差で影が残らないよう、1px余裕を持たせる
      const moreRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      if (moreRight) el.dataset.moreRight = 'true';
      else delete el.dataset.moreRight;
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    // 画面幅の変化や、行の増減で表の幅が変わったときにも判定し直す
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className={`overflow-auto ${className ?? ''}`}>
      {children}
    </div>
  );
}

// 右端固定の「操作」列（見出し・セル）に付ける影。TableScrollの中でだけ、右に続きがあるときに出る。
// border-collapseの表ではセルのbox-shadowが描画されないため、セルの左外側に疑似要素でグラデーションを置いて影にしている
// （stickyのセルが疑似要素の基準位置になる）
export const actionColumnShadowClass =
  'before:pointer-events-none before:absolute before:inset-y-0 before:right-full before:w-3 before:bg-linear-to-l before:from-black/15 before:to-transparent before:opacity-0 before:transition-opacity in-data-more-right:before:opacity-100';

// 一覧表の見出し行（thead）に付けるクラス（decisions/51）。
// 見出しは折り返さない（whitespace-nowrapはthに継承される）。見出しの幅がそのまま列の最低幅になるので、
// スマホ幅でも「タスク内容」「販売価格（円）」などの見出しが1文字ずつ縦に折れて列が潰れることがない
export const tableHeadClass =
  'bg-gray-50 text-gray-700 font-semibold text-xs uppercase border-b border-gray-200 whitespace-nowrap';

// メモ・タスク名など、長い文章が入る列のセルに付けるクラス（decisions/51）。
// 最低幅を確保して2文字ほどの幅に潰れて縦長になるのを防ぎ、最大幅で表が横に広がりすぎないようにする
export const longTextCellClass = 'min-w-48 max-w-72';

// 表のセルにURLを出すときに、リンクを包む要素に付けるクラス（decisions/51）。
// URLは途中で折り返すと読みづらいので1行のまま出し、長いものはセルの中だけで横スクロールさせる
export const urlCellScrollClass =
  'min-w-40 max-w-72 overflow-x-auto whitespace-nowrap pb-1';
