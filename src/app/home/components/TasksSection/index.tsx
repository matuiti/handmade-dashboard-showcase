'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import HelpButton from '@/components/ui/helpButton';
import ExpandableRow from '../ExpandableRow';
import type { Task, TaskState } from '@/lib/data/tasks-repository';
import { taskUserBadgeClass } from '@/lib/task-user-badge';

// TOPは「見るだけ」の方針（decisions/02参照）のため、このセクションに編集導線は置かず、
// 「誰が・何を・どの状態で進めているか」をひと目で把握できるリストのみ表示する。
// 詳細な登録・ステータス変更・削除は /tasks ページで行う（docs/02-screens/tasks.md参照）。

const STATE_LABEL: Record<TaskState, string> = {
  ready: '未着手',
  doing: '進行中',
  confirmation_waiting: '確認待ち',
  pause: '保留',
  done: '完了',
};

const STATE_BADGE_CLASS: Record<TaskState, string> = {
  ready: 'bg-gray-100 text-gray-600',
  doing: 'bg-ocean-50 text-ocean-700',
  confirmation_waiting: 'bg-amber-50 text-amber-700',
  pause: 'bg-violet-50 text-violet-700',
  done: 'bg-leaf-100 text-leaf-700',
};

const MAX_ROWS = 6;

// GET /api/tasksはwho（メールアドレス）に加え、サーバー側で解決した担当者名・色番号を
// whoName・whoColorIndexとして返す（/api/users自体はadmin限定のため、一覧表示用の
// 名前解決はAPIルート側で行っている。色の割り当てロジックはlib/task-user-badge.ts参照）
type TaskListItem = Task & { whoName: string; whoColorIndex: number };

export default function TasksSection() {
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/tasks')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.message ?? '取得に失敗しました。');
        setTasks(data.tasks);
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

  // 「今動いているもの」を優先して見せる（完了済みは除外し、一覧の下部に回す発想）
  const activeTasks = tasks.filter((task) => task.state !== 'done');
  const rows = activeTasks.slice(0, MAX_ROWS);

  return (
    <section className='space-y-4 rounded-3xl border-2 border-white bg-pastel-lavender/60 shadow-sm p-4 sm:p-6'>
      <div className='flex items-center justify-between gap-3'>
        <h3 className='flex items-center gap-1.5 text-sm sm:text-base font-bold text-gray-800'>
          メンバーのタスク
          <HelpButton text='誰が・何を・どのステータスで進めているかの一覧' />
        </h3>
        <Link
          href='/tasks'
          className='shrink-0 whitespace-nowrap text-xs font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          タスクを管理する ↗
        </Link>
      </div>

      {isLoading ? (
        <p className='text-sm text-gray-400'>読み込み中…</p>
      ) : loadError ? (
        <p className='text-sm text-red-600'>{loadError}</p>
      ) : activeTasks.length === 0 ? (
        <p className='text-sm text-gray-400 bg-white rounded-xl border border-gray-100 p-4'>
          進行中のタスクはありません。
        </p>
      ) : (
        <div className='bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-100'>
          {rows.map((task) => (
            <ExpandableRow
              key={task.id}
              title={task.what}
              detail={task.memo}
              titleClassName='font-semibold text-gray-900'
              right={
                <>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${taskUserBadgeClass(task.whoColorIndex)}`}
                  >
                    {task.whoName}
                  </span>
                  <span
                    className={`shrink-0 inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATE_BADGE_CLASS[task.state]}`}
                  >
                    {STATE_LABEL[task.state]}
                  </span>
                </>
              }
            />
          ))}
          {activeTasks.length > MAX_ROWS && (
            <p className='px-4 py-2 text-[11px] text-gray-400'>
              他 {activeTasks.length - MAX_ROWS} 件
            </p>
          )}
        </div>
      )}
    </section>
  );
}
