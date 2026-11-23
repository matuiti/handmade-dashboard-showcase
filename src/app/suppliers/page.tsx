'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { Supplier, SupplierInput } from '@/lib/data/suppliers-repository';
import type { PurchaseMemo } from '@/lib/data/purchase-memos-repository';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import { useRole } from '@/lib/auth/role-context';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  longTextCellClass,
  tableHeadClass,
  urlCellScrollClass,
} from '@/components/ui/tableScroll';

// shops/page.tsx とトーンを揃えたスタイル定義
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

// 仕入れ先マスタとは別の、単発・少量の買い物をさっと書き残せる自由文メモ欄。
// 「仕入れ先」という言葉には“まとめて仕入れる取引先”というイメージが強く、
// 100均や雑貨店で気軽に買ったものを登録しにくい、という作家からのFBを受けて追加。
// 特定の仕入れ先には紐付けない「自由文の履歴」の考え方。
function PurchaseMemosPanel() {
  const { isAdmin } = useRole();
  const [memos, setMemos] = useState<PurchaseMemo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadMemos = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/purchase-memos');
      const data = await res.json();
      if (!data.ok)
        throw new Error(data.message ?? 'メモの取得に失敗しました。');
      setMemos(data.memos);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'メモの取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch('/api/purchase-memos')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok)
          throw new Error(data.message ?? 'メモの取得に失敗しました。');
        setMemos(data.memos);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : 'メモの取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const resetForm = () => {
    setEditingMemoId(null);
    setNote('');
    setSubmitError(null);
  };

  const openEditMemo = (memo: PurchaseMemo) => {
    setEditingMemoId(memo.id);
    setNote(memo.note);
    setSubmitError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim()) {
      setSubmitError('メモ内容を入力してください。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const url = editingMemoId
        ? `/api/purchase-memos/${editingMemoId}`
        : '/api/purchase-memos';
      const method = editingMemoId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      resetForm();
      await loadMemos();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteMemo = async (memo: PurchaseMemo) => {
    if (!window.confirm('このメモを削除しますか？')) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/purchase-memos/${memo.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      if (editingMemoId === memo.id) resetForm();
      await loadMemos();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  return (
    <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4'>
      <h4 className='flex items-center gap-1.5 text-sm font-bold text-gray-800'>
        自由メモ
        <HelpButton text='なんでもご自由に' />
      </h4>

      {isAdmin && (
        <form onSubmit={handleSubmit} className='space-y-2'>
          {editingMemoId && (
            <p className='text-xs font-semibold text-ocean-600'>メモを編集中</p>
          )}
          <textarea
            className={`${inputClass} min-h-16 resize-y`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder='例: 近所の100均でOPP袋（Mサイズ）がお買い得だった'
          />
          {submitError && (
            <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
              {submitError}
            </p>
          )}
          <div className='flex justify-end gap-2'>
            {editingMemoId && (
              <button
                type='button'
                onClick={resetForm}
                className='rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors'
              >
                キャンセル
              </button>
            )}
            <button
              type='submit'
              disabled={isSubmitting}
              className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
            >
              {isSubmitting
                ? '保存中…'
                : editingMemoId
                  ? '更新する'
                  : '記録する'}
            </button>
          </div>
        </form>
      )}

      {actionError && (
        <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
          {actionError}
        </p>
      )}

      {isLoading ? (
        <p className='text-sm text-gray-400'>読み込み中…</p>
      ) : loadError ? (
        <p className='text-sm text-red-600'>{loadError}</p>
      ) : memos.length === 0 ? (
        <p className='text-sm text-gray-400'>まだメモがありません。</p>
      ) : (
        <ul className='space-y-2 max-h-60 overflow-y-auto pr-1'>
          {memos.map((memo) => (
            <li
              key={memo.id}
              className='flex items-start justify-between gap-3 py-2 border-b border-gray-50 last:border-0'
            >
              <div className='flex flex-1 items-start gap-3 min-w-0'>
                <span className='shrink-0 text-xs font-semibold text-gray-400 tabular-nums w-20'>
                  {memo.createdAt || '日付不明'}
                </span>
                <ExpandableText
                  text={memo.note}
                  className='min-w-0 flex-1 text-sm text-gray-700'
                />
              </div>
              {isAdmin && (
                <RowActions className='shrink-0'>
                  <RowActionButton
                    variant='edit'
                    onClick={() => openEditMemo(memo)}
                  >
                    編集
                  </RowActionButton>
                  <RowActionButton
                    variant='delete'
                    onClick={() => handleDeleteMemo(memo)}
                  >
                    削除
                  </RowActionButton>
                </RowActions>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const emptySupplierForm: SupplierInput = { name: '', url: '', memo: '' };

// 旧「材料」ページ。材料マスタの廃止に伴い、仕入れ先（Supplier）と自由メモ（PurchaseMemo）だけを
// 扱うページに縮小し、URLも /materials から /suppliers に変更した（decisions/42参照。
// 旧URLは next.config.ts のリダイレクトで転送している）。
export default function SuppliersPage() {
  const { isAdmin } = useRole();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(
    null,
  );
  const [form, setForm] = useState<SupplierInput>(emptySupplierForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadSuppliers = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/suppliers');
      const data = await res.json();
      if (!data.ok)
        throw new Error(data.message ?? '仕入れ先一覧の取得に失敗しました。');
      setSuppliers(data.suppliers);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : '仕入れ先一覧の取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する形にしている
  // （react-hooks/set-state-in-effect 対応。shops/page.tsx と同じ方針）。
  useEffect(() => {
    let cancelled = false;
    fetch('/api/suppliers')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok)
          throw new Error(data.message ?? '仕入れ先一覧の取得に失敗しました。');
        setSuppliers(data.suppliers);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : '仕入れ先一覧の取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const closeForm = () => {
    setShowRegisterForm(false);
    setEditingSupplierId(null);
    setForm(emptySupplierForm);
    setSubmitError(null);
  };

  const openCreateForm = () => {
    if (showRegisterForm && !editingSupplierId) {
      closeForm();
      return;
    }
    setEditingSupplierId(null);
    setForm(emptySupplierForm);
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  const openEditForm = (supplier: Supplier) => {
    setEditingSupplierId(supplier.id);
    setForm({ name: supplier.name, url: supplier.url, memo: supplier.memo });
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  const handleDelete = async (supplier: Supplier) => {
    if (!window.confirm(`「${supplier.name}」を削除しますか？`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/suppliers/${supplier.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await loadSuppliers();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setSubmitError('仕入れ先名は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const url = editingSupplierId
        ? `/api/suppliers/${editingSupplierId}`
        : '/api/suppliers';
      const method = editingSupplierId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      closeForm();
      await loadSuppliers();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // フォームを開いている間は一覧・自由メモを隠してフォームだけを出す（decisions/45）
  const isFormOpen = isAdmin && showRegisterForm;
  useScrollToTopOnOpen(isFormOpen);

  return (
    <section className='space-y-5 sm:space-y-6'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            仕入れ先
            <HelpButton text='仕入れ先のリンクとメモ書き' />
          </h2>
        </div>
        {isAdmin && (
          <button
            type='button'
            onClick={openCreateForm}
            className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
          >
            {showRegisterForm && !editingSupplierId
              ? '閉じる'
              : '＋ 仕入れ先を登録'}
          </button>
        )}
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4'
        >
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <Field label='仕入れ先名' required>
              <input
                className={inputClass}
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder='例: 生地問屋あさひ'
              />
            </Field>
            <Field label='URL'>
              <input
                className={inputClass}
                value={form.url}
                onChange={(e) =>
                  setForm((f) => ({ ...f, url: e.target.value }))
                }
                placeholder='例: https://example.com'
              />
            </Field>
          </div>
          <Field label='メモ'>
            <textarea
              className={`${inputClass} min-h-16 resize-y`}
              value={form.memo}
              onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
              placeholder='例: まとめ買いで割引あり'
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
              {isSubmitting
                ? '保存中…'
                : editingSupplierId
                  ? '更新する'
                  : '登録する'}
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
            {isLoading ? (
              <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
            ) : loadError ? (
              <p className='p-6 text-sm text-red-600'>{loadError}</p>
            ) : suppliers.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                まだ仕入れ先が登録されていません。「＋
                仕入れ先を登録」から追加してください。
              </p>
            ) : (
              <TableScroll className='max-h-100'>
                <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        仕入れ先名
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        URL
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        メモ
                      </th>
                      {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する（売上・イベントと同じ） */}
                      {isAdmin && (
                        <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                          操作
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-gray-100 bg-white'>
                    {suppliers.map((supplier) => (
                      <tr
                        key={supplier.id}
                        className='group hover:bg-gray-50/50 transition-colors duration-150'
                      >
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold text-gray-900 whitespace-nowrap align-top'>
                          {supplier.name}
                        </td>
                        {/* URLは折り返さず1行のまま、長いものはセルの中だけで横スクロールする（decisions/51）。
                            途中で折り返すとURLとして読みづらく、列を広げるとメモ列が潰れるため */}
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 align-top'>
                          {supplier.url ? (
                            <div className={urlCellScrollClass}>
                              <a
                                href={supplier.url}
                                target='_blank'
                                rel='noreferrer'
                                className='text-ocean-600 hover:text-ocean-800 transition-colors'
                              >
                                {supplier.url}
                              </a>
                            </div>
                          ) : (
                            '−'
                          )}
                        </td>
                        <td className={`py-3 sm:py-3.5 px-4 sm:px-6 align-top ${longTextCellClass}`}>
                          <ExpandableText text={supplier.memo} />
                        </td>
                        {isAdmin && (
                          <td className={`sticky right-0 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150 align-top bg-white group-hover:bg-gray-50`}>
                            <RowActions>
                              <RowActionButton
                                variant='edit'
                                onClick={() => openEditForm(supplier)}
                              >
                                編集
                              </RowActionButton>
                              <RowActionButton
                                variant='delete'
                                onClick={() => handleDelete(supplier)}
                              >
                                削除
                              </RowActionButton>
                            </RowActions>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </div>

          <PurchaseMemosPanel />
        </>
      )}
    </section>
  );
}
