'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Idea } from '@/lib/data/ideas-repository';
import { useRole } from '@/lib/auth/role-context';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';

const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

// GET /api/ideasはwho（メールアドレス）に加え、サーバー側で解決した登録者名を
// whoNameとして返す（/api/users自体はadmin限定のため、一覧表示用の名前解決は
// APIルート側で行っている。src/app/api/ideas/route.ts参照）
type IdeaListItem = Idea & { whoName: string };

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function IdeasPage() {
  const { isAdmin, currentUserEmail } = useRole();

  const [ideas, setIdeas] = useState<IdeaListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [newIdeaText, setNewIdeaText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadIdeas = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/ideas');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '取得に失敗しました。');
      setIdeas(data.ideas);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : '取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みはPromiseチェーンのコールバック内でのみsetStateする
  // （react-hooks/set-state-in-effect対応。tasks/page.tsxと同じ方針）。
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

  const canManage = (idea: Idea) =>
    isAdmin || (!!currentUserEmail && idea.who === currentUserEmail);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newIdeaText.trim()) {
      setSubmitError('アイデアの内容を入力してください。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: newIdeaText }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '登録に失敗しました。');
      setNewIdeaText('');
      await loadIdeas();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '登録に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // 一覧のカードから開く「編集」も、SHOPSなどと同じ「同じ対象を再クリックしたら閉じる」
  // トグル方式にする（decisions/12）
  const openEditForm = (idea: Idea) => {
    if (editingIdeaId === idea.id) {
      setEditingIdeaId(null);
      return;
    }
    setEditingIdeaId(idea.id);
    setEditText(idea.idea);
    setEditError(null);
  };

  const closeEditForm = () => {
    setEditingIdeaId(null);
    setEditText('');
    setEditError(null);
  };

  const handleSaveEdit = async (idea: Idea) => {
    if (!editText.trim()) {
      setEditError('アイデアの内容を入力してください。');
      return;
    }
    setIsSavingEdit(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/ideas/${idea.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea: editText }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '更新に失敗しました。');
      closeEditForm();
      await loadIdeas();
    } catch (error) {
      setEditError(
        error instanceof Error ? error.message : '更新に失敗しました。',
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async (idea: Idea) => {
    if (!window.confirm('このアイデアを削除しますか？')) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/ideas/${idea.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      if (editingIdeaId === idea.id) closeEditForm();
      await loadIdeas();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  return (
    <div className='space-y-8'>
      <div className='border-b border-gray-200 pb-3'>
        <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
          アイデア - いつかやりたいことメモ
          <HelpButton text='「いつかこんなことしたらいいかも」という、作家活動に関する気楽なアイデアメモ。思いついたら気軽に書き残してください' />
        </h2>
      </div>

      <form
        onSubmit={handleSubmit}
        className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-3'
      >
        <textarea
          className={`${inputClass} min-h-20 resize-y`}
          value={newIdeaText}
          onChange={(e) => setNewIdeaText(e.target.value)}
          placeholder='例: 秋冬向けに深緑・からし色のミニポーチを作りたい'
        />
        {submitError && (
          <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
            {submitError}
          </p>
        )}
        <div className='flex justify-end'>
          <button
            type='submit'
            disabled={isSubmitting}
            className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
          >
            {isSubmitting ? '登録中…' : '＋ アイデアを登録'}
          </button>
        </div>
      </form>

      {actionError && (
        <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
          {actionError}
        </p>
      )}

      <div className='space-y-3'>
        <div className='flex items-center justify-between'>
          <h4 className='text-sm font-bold text-gray-800'>アイデア一覧（新しい順）</h4>
          <span className='text-xs text-gray-400'>{ideas.length}件</span>
        </div>

        {isLoading ? (
          <p className='text-sm text-gray-400'>読み込み中…</p>
        ) : loadError ? (
          <p className='text-sm text-red-600'>{loadError}</p>
        ) : ideas.length === 0 ? (
          <p className='text-sm text-gray-400 bg-white rounded-xl border border-gray-100 p-4'>
            まだアイデアが登録されていません。上のフォームから追加してください。
          </p>
        ) : (
          <div className='space-y-3'>
            {ideas.map((idea) => {
              const editable = canManage(idea);
              const isEditing = editingIdeaId === idea.id;
              return (
                <div
                  key={idea.id}
                  className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 space-y-2'
                >
                  <div className='flex items-start justify-between gap-3'>
                    <div className='flex items-baseline gap-2 min-w-0'>
                      <span className='shrink-0 text-xs font-semibold text-gray-500'>
                        {idea.whoName}
                      </span>
                      <span className='shrink-0 text-[11px] text-gray-400 tabular-nums'>
                        {formatDateTime(idea.createdAt)}
                      </span>
                    </div>
                    {editable && (
                      <RowActions className='shrink-0'>
                        <RowActionButton
                          variant='edit'
                          onClick={() => openEditForm(idea)}
                        >
                          {isEditing ? '閉じる' : '編集'}
                        </RowActionButton>
                        <RowActionButton
                          variant='delete'
                          onClick={() => handleDelete(idea)}
                        >
                          削除
                        </RowActionButton>
                      </RowActions>
                    )}
                  </div>

                  {isEditing ? (
                    <div className='space-y-2'>
                      <textarea
                        className={`${inputClass} min-h-16 resize-y`}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                      />
                      {editError && (
                        <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
                          {editError}
                        </p>
                      )}
                      <div className='flex justify-end gap-2'>
                        <button
                          type='button'
                          onClick={closeEditForm}
                          className='rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors'
                        >
                          キャンセル
                        </button>
                        <button
                          type='button'
                          onClick={() => handleSaveEdit(idea)}
                          disabled={isSavingEdit}
                          className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
                        >
                          {isSavingEdit ? '保存中…' : '更新する'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ExpandableText
                      text={idea.idea}
                      lines={3}
                      className='text-sm text-gray-900'
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
