'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Task, TaskInput, TaskState } from '@/lib/data/tasks-repository';
import type { User } from '@/lib/data/users-repository';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import { useRole } from '@/lib/auth/role-context';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  longTextCellClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

// suppliers/page.tsx・shops/page.tsx とトーンを揃えたスタイル定義
const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

const labelClass = 'text-xs font-semibold text-gray-500';

function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className='flex flex-col gap-1'>
      <span className={labelClass}>
        {label}
        {required && <span className='text-red-600 ml-0.5'>*</span>}
      </span>
      {children}
    </label>
  );
}

const STATE_OPTIONS: { value: TaskState; label: string }[] = [
  { value: 'ready', label: '未着手' },
  { value: 'doing', label: '進行中' },
  { value: 'confirmation_waiting', label: '確認待ち' },
  { value: 'pause', label: '保留' },
  { value: 'done', label: '完了' },
];

const STATE_LABEL: Record<TaskState, string> = Object.fromEntries(
  STATE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<TaskState, string>;

const STATE_BADGE_CLASS: Record<TaskState, string> = {
  ready: 'bg-gray-100 text-gray-600',
  doing: 'bg-ocean-50 text-ocean-700',
  confirmation_waiting: 'bg-amber-50 text-amber-700',
  pause: 'bg-violet-50 text-violet-700',
  done: 'bg-leaf-100 text-leaf-700',
};

const emptyForm: TaskInput = {
  who: '',
  what: '',
  state: 'ready',
  memo: '',
};

// GET /api/tasksはwho（メールアドレス）に加え、サーバー側で解決した担当者名をwhoNameとして返す
// （/api/users自体はadmin限定のため、一覧表示用の名前解決はAPIルート側で行っている）
type TaskListItem = Task & { whoName: string };

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function TasksPage() {
  const { isAdmin, currentUserEmail } = useRole();

  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // 担当者プルダウンはadmin（新規登録・編集）でのみ使う。/api/usersはメールアドレスを
  // 含むため管理者限定のAPIなので、isAdmin時のみ取得する（decisions/16参照）。
  const [users, setUsers] = useState<User[]>([]);

  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [form, setForm] = useState<TaskInput>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadTasks = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '取得に失敗しました。');
      setTasks(data.tasks);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : '取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みはPromiseチェーンのコールバック内でのみsetStateする
  // （react-hooks/set-state-in-effect対応。suppliers/page.tsxと同じ方針）。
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

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetch('/api/users')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok) setUsers(data.users);
      })
      .catch(() => {
        // 担当者名の表示は他機能に影響しないため、失敗時は静かに諦める
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const canManage = (task: Task) =>
    isAdmin || (!!currentUserEmail && task.who === currentUserEmail);

  const closeForm = () => {
    setShowRegisterForm(false);
    setEditingTaskId(null);
    setForm(emptyForm);
    setSubmitError(null);
  };

  const openCreateForm = () => {
    if (showRegisterForm && !editingTaskId) {
      closeForm();
      return;
    }
    setEditingTaskId(null);
    // memberは自分自身のタスクとしてしか登録できないため、担当者を自分に固定する
    setForm({ ...emptyForm, who: isAdmin ? '' : currentUserEmail ?? '' });
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  // SHOPSなどと同じ「同じ対象を再クリックしたら閉じる」トグル方式（decisions/12）
  const openEditForm = (task: Task) => {
    if (showRegisterForm && editingTaskId === task.id) {
      closeForm();
      return;
    }
    setEditingTaskId(task.id);
    setForm({ who: task.who, what: task.what, state: task.state, memo: task.memo });
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.who) {
      setSubmitError('担当者を選択してください。');
      return;
    }
    if (!form.what.trim()) {
      setSubmitError('タスク名を入力してください。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const url = editingTaskId ? `/api/tasks/${editingTaskId}` : '/api/tasks';
      const method = editingTaskId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      closeForm();
      await loadTasks();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStateChange = async (task: Task, state: TaskState) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          who: task.who,
          what: task.what,
          state,
          memo: task.memo,
        }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '更新に失敗しました。');
      await loadTasks();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '更新に失敗しました。',
      );
    }
  };

  const handleDelete = async (task: Task) => {
    if (!window.confirm(`「${task.what}」を削除しますか？`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      if (editingTaskId === task.id) closeForm();
      await loadTasks();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  // フォームを開いている間は一覧を隠してフォームだけを出す（decisions/45）
  const isFormOpen = showRegisterForm;
  useScrollToTopOnOpen(isFormOpen);

  return (
    <div className='space-y-8'>
      <div className='flex items-start justify-between gap-4 border-b border-gray-200 pb-3'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            メンバーのタスク管理
            <HelpButton text='誰が・何を・どのステータスで進めているかの一覧' />
          </h2>
        </div>
        <button
          type='button'
          onClick={openCreateForm}
          className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
        >
          {showRegisterForm && !editingTaskId ? '閉じる' : '＋ タスクを登録'}
        </button>
      </div>

      {showRegisterForm && (
        <form
          onSubmit={handleSubmit}
          className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4'
        >
          {editingTaskId && (
            <p className='text-xs font-semibold text-ocean-600'>タスクを編集中</p>
          )}
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <Field label='担当者' required>
              {isAdmin ? (
                <div className='relative'>
                  <select
                    className={`${inputClass} appearance-none pr-9`}
                    value={form.who}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, who: e.target.value }))
                    }
                  >
                    <option value=''>選択してください</option>
                    {users.map((user) => (
                      <option key={user.email} value={user.email}>
                        {user.name || user.email}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
                </div>
              ) : (
                // memberは自分自身のタスクとしてのみ登録できるため、担当者は自分固定（変更不可）
                <p className={`${inputClass} bg-gray-50 text-gray-500`}>
                  自分（{form.who || currentUserEmail}）
                </p>
              )}
            </Field>
            <Field label='進行ステータス' required>
              <div className='relative'>
                <select
                  className={`${inputClass} appearance-none pr-9`}
                  value={form.state}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      state: e.target.value as TaskState,
                    }))
                  }
                >
                  {STATE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
              </div>
            </Field>
          </div>
          <Field label='タスク名' required>
            <input
              className={inputClass}
              value={form.what}
              onChange={(e) => setForm((f) => ({ ...f, what: e.target.value }))}
              placeholder='例: 花柄ミニポーチの秋冬カラー試作'
            />
          </Field>
          <Field label='タスク内容'>
            <textarea
              className={`${inputClass} min-h-16 resize-y`}
              value={form.memo}
              onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
              placeholder='例: 生地サンプルが届き次第着手。'
            />
          </Field>

          {submitError && (
            <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
              {submitError}
            </p>
          )}

          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={closeForm}
              className='rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors'
            >
              キャンセル
            </button>
            <button
              type='submit'
              disabled={isSubmitting}
              className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
            >
              {isSubmitting ? '保存中…' : editingTaskId ? '更新する' : '登録する'}
            </button>
          </div>
        </form>
      )}

      {!isFormOpen && (
        <>
          {actionError && (
            <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
              {actionError}
            </p>
          )}

          <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
            <div className='p-3.5 sm:p-4 border-b border-gray-100 flex items-center justify-between'>
              <h4 className='text-sm font-bold text-gray-800'>タスク一覧</h4>
              <span className='text-xs text-gray-400'>{tasks.length}件</span>
            </div>

            {isLoading ? (
              <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
            ) : loadError ? (
              <p className='p-6 text-sm text-red-600'>{loadError}</p>
            ) : tasks.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                まだタスクが登録されていません。
                「＋ タスクを登録」から追加してください。
              </p>
            ) : (
              <TableScroll className='max-h-150'>
                <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        担当者
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        タスク名
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        ステータス
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        タスク内容
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        最終更新
                      </th>
                      {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する（売上・イベントと同じ） */}
                      <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-gray-100 bg-white'>
                    {tasks.map((task) => {
                      const editable = canManage(task);
                      return (
                        <tr
                          key={task.id}
                          className={`group transition-colors duration-150 ${
                            task.state === 'done'
                              ? 'bg-gray-50/60 text-gray-400'
                              : 'hover:bg-gray-50/50'
                          }`}
                        >
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold whitespace-nowrap text-gray-900'>
                            {task.whoName}
                          </td>
                          <td
                            className={`py-3 sm:py-3.5 px-4 sm:px-6 ${longTextCellClass} ${
                              task.state === 'done' ? 'line-through' : 'text-gray-900'
                            }`}
                          >
                            <ExpandableText text={task.what} />
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                            {editable ? (
                              <div className='relative inline-block'>
                                <select
                                  className={`appearance-none rounded-full pl-3 pr-7 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${STATE_BADGE_CLASS[task.state]}`}
                                  value={task.state}
                                  onChange={(e) =>
                                    handleStateChange(
                                      task,
                                      e.target.value as TaskState,
                                    )
                                  }
                                >
                                  {STATE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown className='pointer-events-none absolute right-1.5 top-1/2 size-3 -translate-y-1/2 text-current opacity-60' />
                              </div>
                            ) : (
                              <span
                                className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATE_BADGE_CLASS[task.state]}`}
                              >
                                {STATE_LABEL[task.state]}
                              </span>
                            )}
                          </td>
                          <td className={`py-3 sm:py-3.5 px-4 sm:px-6 ${longTextCellClass}`}>
                            <ExpandableText text={task.memo} />
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap text-xs text-gray-400 tabular-nums'>
                            {formatDateTime(task.updatedAt)}
                          </td>
                          <td
                            className={`sticky right-0 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150 ${
                              task.state === 'done'
                                ? 'bg-gray-50'
                                : 'bg-white group-hover:bg-gray-50'
                            }`}
                          >
                            <RowActions>
                              {isAdmin && (
                                <RowActionButton
                                  variant='edit'
                                  onClick={() => openEditForm(task)}
                                >
                                  編集
                                </RowActionButton>
                              )}
                              {editable && (
                                <RowActionButton
                                  variant='delete'
                                  onClick={() => handleDelete(task)}
                                >
                                  削除
                                </RowActionButton>
                              )}
                            </RowActions>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </div>
        </>
      )}
    </div>
  );
}
