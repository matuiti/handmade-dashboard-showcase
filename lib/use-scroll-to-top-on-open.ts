'use client';

import { useEffect } from 'react';

/**
 * 登録・編集フォームを開いている間は一覧などを隠してフォームだけを出す（decisions/45）。
 * 一覧の下の方で「編集」を押すとページが急に短くなり、フォームの途中や下端に
 * 取り残されるため、フォームを開いたタイミングでページ先頭へ戻す。
 */
export function useScrollToTopOnOpen(isOpen: boolean) {
  useEffect(() => {
    if (isOpen) window.scrollTo({ top: 0 });
  }, [isOpen]);
}
