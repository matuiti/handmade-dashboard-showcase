'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import HelpButton from '@/components/ui/helpButton';
import type { Event } from '@/lib/data/events-repository';
import { daysBetween, todayInJst } from '@/lib/jst-date';

// TOPは「見るだけ」の方針（decisions/02参照）のため、このセクションに編集導線は置かず、
// 次のイベントまでのカウントダウンと直近イベントのカードをラフに表示するだけに留める。
// 詳細な閲覧・登録・編集・削除は /events ページで行う（decisions/34参照）。
// decisions/35を受け、カードのサムネイル表示は廃止しテキストのみに。カードクリックで
// /events?event=<id> に遷移し、該当イベントの詳細パネルが自動で開く。

// 開始日まであと何日か（当日は0、過去は負の値）。日付は日本時間の暦日で数える
function daysUntil(dateStr: string): number {
  return daysBetween(todayInJst(), dateStr);
}

function periodLabel(event: Event): string {
  return event.startDate === event.endDate
    ? event.startDate
    : `${event.startDate} 〜 ${event.endDate}`;
}

const MAX_CARDS = 4;

export default function EventsSection() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/events')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.message ?? '取得に失敗しました。');
        setEvents(data.events);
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

  const today = todayInJst();
  // 「今後」＝まだ終わっていないイベント（開催中も含む）を開始日の早い順に
  const upcoming = events
    .filter((event) => event.endDate >= today)
    .sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : 0));
  const nextEvent = upcoming[0] ?? null;
  const cards = upcoming.slice(0, MAX_CARDS);

  return (
    <section className='space-y-4 rounded-3xl border-2 border-white bg-pastel-sky/45 shadow-sm p-4 sm:p-6'>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='flex items-center gap-1.5 text-sm sm:text-base font-bold text-gray-800'>
          イベント
          <HelpButton text='出展イベントの予定・詳細情報・当日の記録の管理' />
        </h3>
        <Link
          href='/events'
          className='shrink-0 whitespace-nowrap text-xs font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          イベントを管理する ↗
        </Link>
      </div>

      {isLoading ? (
        <p className='text-sm text-gray-400'>読み込み中…</p>
      ) : loadError ? (
        <p className='text-sm text-red-600'>{loadError}</p>
      ) : events.length === 0 ? (
        <p className='text-sm text-gray-400 bg-white rounded-xl border border-gray-100 p-4'>
          まだイベントが登録されていません。
        </p>
      ) : (
        <div className='space-y-4'>
          {nextEvent && (
            <div className='bg-white/80 rounded-xl border-2 border-white shadow-sm p-4 sm:p-5 flex items-center justify-between gap-4'>
              <div>
                <p className='text-xs font-semibold text-ocean-700'>次のイベント</p>
                <p className='text-sm sm:text-base font-bold text-gray-900 mt-0.5'>
                  {nextEvent.name}
                </p>
                <p className='text-xs text-gray-500 mt-0.5'>
                  {periodLabel(nextEvent)}
                  {nextEvent.where ? `（${nextEvent.where}）` : ''}
                </p>
              </div>
              <div className='shrink-0 text-right'>
                {daysUntil(nextEvent.startDate) > 0 ? (
                  <>
                    <p className='text-2xl sm:text-3xl font-bold text-ocean-700 tabular-nums'>
                      あと{daysUntil(nextEvent.startDate)}日
                    </p>
                  </>
                ) : (
                  <p className='text-lg font-bold text-ocean-700'>開催中</p>
                )}
              </div>
            </div>
          )}

          <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
            {cards.map((event) => (
              <Link
                key={event.id}
                href={`/events?event=${event.id}`}
                className='block bg-white rounded-xl border border-gray-100 shadow-sm p-3 space-y-0.5 hover:border-brand-200 hover:shadow-md transition-all'
              >
                <p className='text-xs font-semibold text-gray-900 truncate'>
                  {event.name}
                </p>
                <p className='text-[11px] text-gray-400 truncate'>
                  {periodLabel(event)}
                </p>
                {event.where && (
                  <p className='text-[11px] text-gray-400 truncate'>
                    {event.where}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
