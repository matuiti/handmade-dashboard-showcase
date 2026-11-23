'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { User } from '@/lib/data/users-repository';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import { useRole } from '@/lib/auth/role-context';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import TableScroll, {
  actionColumnShadowClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

// suppliers/page.tsx とトーンを揃えたスタイル定義
const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

const labelClass = 'text-xs font-semibold text-gray-500';

const roleLabel: Record<'admin' | 'member', string> = {
  admin: '管理者',
  member: 'メンバー',
};

function Field({
  label,
  children,
  required,
  help,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  // 項目名の補足説明。見出し横の「?」に収める（decisions/49）
  help?: string;
}) {
  return (
    <label className='flex flex-col gap-1'>
      <span className={`${labelClass} flex items-center gap-1`}>
        <span>
          {label}
          {required && <span className='text-red-600 ml-0.5'>*</span>}
        </span>
        {help && <HelpButton text={help} />}
      </span>
      {children}
    </label>
  );
}

type UserFormState = {
  email: string;
  name: string;
  role: 'admin' | 'member';
};

const emptyUserForm: UserFormState = { email: '', name: '', role: 'member' };

// ユーザーの登録・編集フォーム。新規登録・既存ユーザーの編集の両方をこの1コンポーネントで
// 扱う（editingUserがあれば編集モード）。emailは識別子のため編集モードでは変更不可。
function UserForm({
  editingUser,
  onSaved,
  onCancel,
}: {
  editingUser: User | null;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<UserFormState>(
    editingUser
      ? { email: editingUser.email, name: editingUser.name, role: editingUser.role }
      : emptyUserForm,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.email.trim()) {
      setSubmitError('メールアドレスは必須です。');
      return;
    }
    if (!form.name.trim()) {
      setSubmitError('名前は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const url = editingUser
        ? `/api/users/${encodeURIComponent(editingUser.email)}`
        : '/api/users';
      const method = editingUser ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      await onSaved();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4'
    >
      <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
        <Field label='メールアドレス' help='Googleログインに使うメールアドレスです' required>
          <input
            type='email'
            className={inputClass}
            value={form.email}
            disabled={!!editingUser}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            placeholder='例: example@example.com'
          />
        </Field>
        <Field label='名前' help='アプリ内で表示される名前です' required>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder='例: 山田太郎'
          />
        </Field>
        <Field label='役割'>
          <div className='relative'>
            <select
              className={`${inputClass} appearance-none pr-9`}
              value={form.role}
              onChange={(e) =>
                setForm((f) => ({ ...f, role: e.target.value === 'admin' ? 'admin' : 'member' }))
              }
            >
              <option value='member'>メンバー</option>
              <option value='admin'>管理者</option>
            </select>
            <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
          </div>
        </Field>
      </div>

      {submitError && (
        <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
          {submitError}
        </p>
      )}

      <div className='flex justify-end gap-2'>
        <button
          type='button'
          onClick={onCancel}
          className='rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors'
        >
          キャンセル
        </button>
        <button
          type='submit'
          disabled={isSubmitting}
          className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
        >
          {isSubmitting ? '保存中…' : editingUser ? '更新する' : '登録する'}
        </button>
      </div>
    </form>
  );
}

export default function UsersPage() {
  const { isAdmin, currentUserEmail } = useRole();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  const loadUsers = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'ユーザー一覧の取得に失敗しました。');
      setUsers(data.users);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'ユーザー一覧の取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する（他ページと同じ方針）。
  useEffect(() => {
    let cancelled = false;
    fetch('/api/users')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.message ?? 'ユーザー一覧の取得に失敗しました。');
        setUsers(data.users);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : 'ユーザー一覧の取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openCreateForm = () => {
    setEditingUser(null);
    setActionError(null);
    setShowCreateForm((v) => !v);
  };

  const openEditForm = (user: User) => {
    setShowCreateForm(false);
    setEditingUser(user);
    setActionError(null);
  };

  const closeForms = () => {
    setShowCreateForm(false);
    setEditingUser(null);
  };

  const handleSaved = async () => {
    closeForms();
    await loadUsers();
  };

  const handleDelete = async (user: User) => {
    if (!window.confirm(`「${user.name}」（${user.email}）を削除しますか？`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/users/${encodeURIComponent(user.email)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await loadUsers();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '削除に失敗しました。');
    }
  };

  const isSelf = (user: User) =>
    !!currentUserEmail && currentUserEmail.toLowerCase() === user.email.toLowerCase();

  // フォームを開いている間は一覧を隠してフォームだけを出す（decisions/45）
  const isFormOpen = isAdmin && (showCreateForm || editingUser !== null);
  useScrollToTopOnOpen(isFormOpen);

  return (
    <div className='space-y-8'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            ユーザー管理
            <HelpButton text='ログインできるメンバーの登録・役割変更・削除（管理者限定）' />
          </h2>
        </div>
        {isAdmin && (
          <button
            type='button'
            onClick={openCreateForm}
            className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
          >
            {showCreateForm ? '閉じる' : '＋ ユーザーを登録'}
          </button>
        )}
      </div>

      {!isAdmin && !isLoading && (
        <p className='text-sm text-gray-400 bg-white rounded-xl border border-gray-100 p-6'>
          このページは管理者のみ利用できます。
        </p>
      )}

      {isAdmin && showCreateForm && (
        <UserForm editingUser={null} onSaved={handleSaved} onCancel={closeForms} />
      )}

      {isAdmin && editingUser && (
        <div className='space-y-2'>
          <p className='text-sm font-semibold text-gray-900'>
            「{editingUser.name}」を編集
          </p>
          <UserForm editingUser={editingUser} onSaved={handleSaved} onCancel={closeForms} />
        </div>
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
              <h4 className='text-sm font-bold text-gray-800'>ユーザー一覧</h4>
              <span className='text-xs text-gray-400'>{users.length}件</span>
            </div>

            {isLoading ? (
              <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
            ) : loadError ? (
              <p className='p-6 text-sm text-red-600'>{loadError}</p>
            ) : users.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                まだユーザーが登録されていません。「＋ ユーザーを登録」から追加してください。
              </p>
            ) : (
              <TableScroll className='max-h-150'>
                <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        名前
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        メールアドレス
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        役割
                      </th>
                      {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する（売上・イベントと同じ） */}
                      <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                        操作
                      </th>
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-gray-100 bg-white'>
                    {users.map((user) => (
                      <tr
                        key={user.email}
                        className='group hover:bg-gray-50/50 transition-colors duration-150'
                      >
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold text-gray-900 whitespace-nowrap'>
                          {user.name}
                          {isSelf(user) && (
                            <span className='ml-2 text-xs font-normal text-gray-400'>
                              （自分）
                            </span>
                          )}
                        </td>
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                          {user.email}
                        </td>
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                          {roleLabel[user.role]}
                        </td>
                        <td className={`sticky right-0 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150 bg-white group-hover:bg-gray-50`}>
                          <RowActions>
                            <RowActionButton
                              variant='edit'
                              onClick={() => openEditForm(user)}
                            >
                              編集
                            </RowActionButton>
                            {!isSelf(user) && (
                              <RowActionButton
                                variant='delete'
                                onClick={() => handleDelete(user)}
                              >
                                削除
                              </RowActionButton>
                            )}
                          </RowActions>
                        </td>
                      </tr>
                    ))}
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
