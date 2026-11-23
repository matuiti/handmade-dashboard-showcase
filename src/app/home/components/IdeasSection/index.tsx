'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import HelpButton from '@/components/ui/helpButton';
import ExpandableRow from '../ExpandableRow';
import type { Idea } from '@/lib/data/ideas-repository';
import { taskUserBadgeClass } from '@/lib/task-user-badge';

// TOPは「見るだけ」の方針（decisions/02参照）のため、このセクションに編集導線は置かず、
// 直近のアイデアを数件見せるだけに留める。登録・編集・削除は /ideas ページで行う
// （decisions/36・02-screens/ideas.md参照）。TasksSectionと見た目を揃えるため、
// カード表示ではなく行リスト表示にしている。

const MAX_ROWS = 3;

// GET /api/ideasはwho（メールアドレス）に加え、サーバー側で解決した登録者名・色番号を
// whoName・whoColorIndexとして返す（/api/users自体はadmin限定のため。
// src/app/api/ideas/route.ts参照。TasksSectionと同じ色バッジを使う）
type IdeaListItem = Idea & { whoName: string; whoColorIndex: number };

export default function IdeasSection() {
  const [ideas, setIdeas] = useState<IdeaListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/ideas')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.message ?? '取得に失敗しました。');
        setIdeas(data.ideas);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : '取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const rows = ideas.slice(0, MAX_ROWS);

  return (
    <section className='space-y-4 rounded-3xl border-2 border-white bg-pastel-cream/60 shadow-sm p-4 sm:p-6'>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='flex items-center gap-1.5 text-sm sm:text-base font-bold text-gray-800'>
          アイデア
          <HelpButton text='「いつかこんなことしたらいいかも」という、作家活動に関する気楽なアイデアメモ。思いついたら気軽に書き残してください' />
        </h3>
        <Link
          href='/ideas'
          className='shrink-0 whitespace-nowrap text-xs font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          アイデアを管理する ↗
        </Link>
      </div>

      {isLoading ? (
        <p className='text-sm text-gray-400'>読み込み中…</p>
      ) : loadError ? (
        <p className='text-sm text-red-600'>{loadError}</p>
      ) : ideas.length === 0 ? (
        <p className='text-sm text-gray-400 bg-white rounded-xl border border-gray-100 p-4'>
          まだアイデアが登録されていません。
        </p>
      ) : (
        <div className='bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-100'>
          {rows.map((idea) => (
            <ExpandableRow
              key={idea.id}
              title={idea.idea}
              titleClassName='text-gray-900'
              right={
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${taskUserBadgeClass(idea.whoColorIndex)}`}
                >
                  {idea.whoName}
                </span>
              }
            />
          ))}
        </div>
      )}
    </section>
  );
}
