'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Shop, ShopInput } from '@/lib/data/shops-repository';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import { useRole } from '@/lib/auth/role-context';
import { findMergeTargetShop } from '@/lib/merged-shop-sales';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

const emptyForm: ShopInput = {
  shopName: '',
  commissionRate: 0,
  membershipFee: 0,
  closingDay: '',
  tel: '',
  address: '',
  contractStartedAt: '',
  contractEndedAt: '',
  managerInfo: { name: '', tel: '', memo: '' },
  memo: '',
  depositCycle: '',
  lastVisitedAt: '',
  salesMergedIntoShopId: '',
};

// テキスト入力の共通スタイル。SalesSectionの数値表記（tabular-nums）や
// カード見た目（rounded-xl, border-gray-100, shadow-sm）とトーンを揃えている。
const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

const labelClass = 'text-xs font-semibold text-gray-500';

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

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex items-baseline gap-2'>
      <dt className='shrink-0 w-24 text-xs text-gray-400'>{label}</dt>
      <dd className='min-w-0 flex-1 text-sm text-gray-700'>
        <ExpandableText text={value} lines={3} />
      </dd>
    </div>
  );
}

// 取引終了日が今日以前に設定されていれば「取引終了済み」とみなす
// （未来日は「終了予定」の扱いになり、まだ現役の取引として表示する）。
function isContractEnded(shop: Shop): boolean {
  if (!shop.contractEndedAt) return false;
  return new Date(shop.contractEndedAt) <= new Date();
}

function contractPeriodLabel(shop: Shop): string {
  if (!shop.contractStartedAt && !shop.contractEndedAt) return '';
  const start = shop.contractStartedAt || '？';
  return shop.contractEndedAt ? `${start} 〜 ${shop.contractEndedAt}` : `${start} 〜`;
}

// 一覧表からは奥にしまった詳細情報を確認できるパネル。上半分が「お店情報」
// （住所・電話番号・年会費・振込日・取引期間・店舗メモ）、下半分が「担当者情報」で、
// 背景色を分けて一目で見分けられるようにしている。編集は一覧表の「編集」ボタンから
// 登録フォームを開く方式に統一したため、このパネル自体は読み取り専用。
function ShopDetailPanel({
  shop,
  mergeTargetName,
  onClose,
}: {
  shop: Shop;
  mergeTargetName: string; // 売上金額のまとめ先の店名。通常の店舗は空文字（decisions/54）
  onClose: () => void;
}) {
  return (
    <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-5'>
      <div className='flex items-start justify-between gap-4'>
        <div>
          <h3 className='text-sm font-bold text-gray-800'>
            {shop.shopName} の詳細情報
          </h3>
          {isContractEnded(shop) && (
            <p className='text-xs text-gray-400 mt-0.5'>取引は終了済みです</p>
          )}
        </div>
        <button
          type='button'
          onClick={onClose}
          className='shrink-0 text-xs font-semibold text-gray-400 hover:text-gray-600 transition-colors'
        >
          閉じる
        </button>
      </div>

      <div className='space-y-2'>
        <p className='text-xs font-bold text-ocean-700 flex items-center gap-1.5'>
          <span className='inline-block size-1.5 rounded-full bg-ocean-400' />
          お店情報
        </p>
        <dl className='bg-ocean-50/70 rounded-lg border border-ocean-100 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2'>
          <DetailRow label='住所' value={shop.address} />
          <DetailRow label='電話番号' value={shop.tel} />
          <DetailRow
            label='年会費'
            value={shop.membershipFee ? `${shop.membershipFee}円` : ''}
          />
          <DetailRow label='振込日' value={shop.depositCycle} />
          <DetailRow label='取引期間' value={contractPeriodLabel(shop)} />
          <DetailRow
            label='売上のまとめ先'
            value={mergeTargetName ? `${mergeTargetName}にまとめて入力` : ''}
          />
          <DetailRow label='店舗メモ' value={shop.memo} />
        </dl>
      </div>

      <div className='space-y-2'>
        <p className='text-xs font-bold text-leaf-700 flex items-center gap-1.5'>
          <span className='inline-block size-1.5 rounded-full bg-leaf-400' />
          担当者情報
        </p>
        <dl className='bg-leaf-50 rounded-lg border border-leaf-100 p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2'>
          <DetailRow label='担当者名' value={shop.managerInfo.name} />
          <DetailRow label='担当者電話番号' value={shop.managerInfo.tel} />
          <DetailRow label='担当者メモ' value={shop.managerInfo.memo} />
        </dl>
      </div>
    </div>
  );
}

export default function ShopsPage() {
  const { isAdmin } = useRole();
  const [shops, setShops] = useState<Shop[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<ShopInput>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [detailShop, setDetailShop] = useState<Shop | null>(null);

  const loadShops = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/shops');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '店舗一覧の取得に失敗しました。');
      setShops(data.shops);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : '店舗一覧の取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する形にしている
  // （react-hooks/set-state-in-effect 対応）。再読み込み（登録後など）は
  // 上のloadShopsをイベントハンドラから直接呼び出す。
  useEffect(() => {
    let cancelled = false;
    fetch('/api/shops')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) {
          throw new Error(data.message ?? '店舗一覧の取得に失敗しました。');
        }
        setShops(data.shops);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : '店舗一覧の取得に失敗しました。',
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
    setEditingShopId(null);
    setForm(emptyForm);
    setSubmitError(null);
  };

  const openCreateForm = () => {
    if (showRegisterForm && !editingShopId) {
      closeForm();
      return;
    }
    setEditingShopId(null);
    setForm(emptyForm);
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  const openEditForm = (shop: Shop) => {
    setEditingShopId(shop.id);
    setForm({
      shopName: shop.shopName,
      commissionRate: shop.commissionRate,
      membershipFee: shop.membershipFee,
      closingDay: shop.closingDay,
      tel: shop.tel,
      address: shop.address,
      contractStartedAt: shop.contractStartedAt,
      contractEndedAt: shop.contractEndedAt,
      managerInfo: { ...shop.managerInfo },
      memo: shop.memo,
      depositCycle: shop.depositCycle,
      lastVisitedAt: shop.lastVisitedAt,
      salesMergedIntoShopId: shop.salesMergedIntoShopId,
    });
    setSubmitError(null);
    setShowRegisterForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.shopName.trim()) {
      setSubmitError('店舗名は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const url = editingShopId ? `/api/shops/${editingShopId}` : '/api/shops';
      const method = editingShopId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      closeForm();
      await loadShops();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (shop: Shop) => {
    if (!window.confirm(`「${shop.shopName}」を削除しますか？`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/shops/${shop.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await loadShops();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '削除に失敗しました。');
    }
  };

  // フォームを開いている間は一覧・詳細を隠してフォームだけを出す（decisions/45）
  const isFormOpen = isAdmin && showRegisterForm;

  // 売上金額のまとめ先の候補（decisions/54）。まとめは1段だけにするため、自分自身と、
  // それ自体が他にまとめられている店舗は除く。他の店舗のまとめ先になっている店舗は、
  // 自分を別の店舗にまとめられない（サーバー側 shops-repository でも同じ検証をしている）。
  const mergeTargetCandidates = shops.filter(
    (shop) => shop.id !== editingShopId && !shop.salesMergedIntoShopId,
  );
  const isMergeTargetOfOthers =
    editingShopId !== null &&
    shops.some((shop) => shop.salesMergedIntoShopId === editingShopId);
  useScrollToTopOnOpen(isFormOpen);

  return (
    <section className='space-y-5 sm:space-y-6'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            店舗
            <HelpButton text='委託先・ネットショップの一覧と新規登録' />
          </h2>
        </div>
        {isAdmin && (
          <button
            type='button'
            onClick={openCreateForm}
            className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
          >
            {showRegisterForm && !editingShopId ? '閉じる' : '＋ 店舗を登録'}
          </button>
        )}
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-5'
        >
          <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
            <Field label='店舗名 / プラットフォーム名' required>
              <input
                className={inputClass}
                value={form.shopName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, shopName: e.target.value }))
                }
                placeholder='例: 雑貨店ことり'
              />
            </Field>
            <Field label='住所'>
              <input
                className={inputClass}
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                placeholder='例: 福岡県福岡市中央区大名1-1-1'
              />
            </Field>
            <Field label='電話番号'>
              <input
                className={inputClass}
                value={form.tel}
                onChange={(e) =>
                  setForm((f) => ({ ...f, tel: e.target.value }))
                }
                placeholder='例: 092-111-2222'
              />
            </Field>
            <Field label='販売手数料（%）'>
              <input
                type='number'
                min={0}
                max={100}
                step='0.1'
                className={inputClass}
                value={form.commissionRate === 0 ? '' : form.commissionRate}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    commissionRate: Number(e.target.value) || 0,
                  }))
                }
              />
            </Field>
            <Field label='年会費'>
              <input
                type='number'
                min={0}
                step='1'
                className={inputClass}
                value={form.membershipFee === 0 ? '' : form.membershipFee}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    membershipFee: Number(e.target.value) || 0,
                  }))
                }
              />
            </Field>
            <Field label='締め日'>
              <input
                className={inputClass}
                value={form.closingDay}
                onChange={(e) =>
                  setForm((f) => ({ ...f, closingDay: e.target.value }))
                }
                placeholder='例: 20日 / 月末'
              />
            </Field>
            <Field label='振込日'>
              <input
                className={inputClass}
                value={form.depositCycle}
                onChange={(e) =>
                  setForm((f) => ({ ...f, depositCycle: e.target.value }))
                }
                placeholder='例: 翌月末'
              />
            </Field>
            <Field label='取引開始日'>
              <input
                type='date'
                className={inputClass}
                value={form.contractStartedAt}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    contractStartedAt: e.target.value,
                  }))
                }
              />
            </Field>
            <Field label='取引終了日（継続中は空欄）'>
              <input
                type='date'
                className={inputClass}
                value={form.contractEndedAt}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    contractEndedAt: e.target.value,
                  }))
                }
              />
            </Field>
            <Field label='前回訪問日'>
              <input
                type='date'
                className={inputClass}
                value={form.lastVisitedAt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, lastVisitedAt: e.target.value }))
                }
              />
            </Field>
            <Field
              label='売上金額のまとめ先'
              help='明細が他の店舗とまとまっている場合に選びます。この店舗の売上入力では金額を入れず（個数とメモだけ）、売上金額・諸経費はまとめ先の店舗に合わせて入力します。TOPの売上では「まとめ先＋この店舗」として合算して表示します'
            >
              <div className='relative'>
                <select
                  className={`${inputClass} appearance-none pr-9 disabled:bg-gray-50 disabled:text-gray-400`}
                  value={form.salesMergedIntoShopId}
                  disabled={isMergeTargetOfOthers}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      salesMergedIntoShopId: e.target.value,
                    }))
                  }
                >
                  <option value=''>なし（この店舗で金額を入力する）</option>
                  {mergeTargetCandidates.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.shopName}
                    </option>
                  ))}
                </select>
                <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
              </div>
              {isMergeTargetOfOthers && (
                <p className='text-xs text-gray-400 mt-1'>
                  他の店舗のまとめ先になっているため、選べません。
                </p>
              )}
            </Field>
          </div>

          <div className='border-t border-gray-100 pt-4 space-y-4'>
            <p className={labelClass}>担当者情報</p>
            <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
              <Field label='担当者名'>
                <input
                  className={inputClass}
                  value={form.managerInfo.name}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      managerInfo: { ...f.managerInfo, name: e.target.value },
                    }))
                  }
                />
              </Field>
              <Field label='担当者電話番号'>
                <input
                  className={inputClass}
                  value={form.managerInfo.tel}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      managerInfo: { ...f.managerInfo, tel: e.target.value },
                    }))
                  }
                />
              </Field>
              <Field label='担当者メモ'>
                <input
                  className={inputClass}
                  value={form.managerInfo.memo}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      managerInfo: { ...f.managerInfo, memo: e.target.value },
                    }))
                  }
                  placeholder='例: LINEで連絡が早い'
                />
              </Field>
            </div>
          </div>

          <Field label='店舗メモ'>
            <textarea
              className={`${inputClass} min-h-20 resize-y`}
              value={form.memo}
              onChange={(e) =>
                setForm((f) => ({ ...f, memo: e.target.value }))
              }
              placeholder='例: 駅近で回転が良い。ポップな色使いの商品が人気'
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
                : editingShopId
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
            <div className='p-3.5 sm:p-4 border-b border-gray-100 flex items-center justify-between'>
              <h3 className='text-sm font-bold text-gray-800'>店舗一覧</h3>
              <span className='text-xs text-gray-400'>{shops.length}件</span>
            </div>

            {isLoading ? (
              <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
            ) : loadError ? (
              <p className='p-6 text-sm text-red-600'>{loadError}</p>
            ) : shops.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                まだ店舗が登録されていません。「＋ 店舗を登録」から追加してください。
              </p>
            ) : (
              <TableScroll className='max-h-150'>
                <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                  <thead className={tableHeadClass}>
                    <tr>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        店舗名
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-gray-900'>
                        販売手数料（%）
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        締め日
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        振込日
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        前回訪問日
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        詳細情報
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
                    {shops.map((shop) => {
                      const ended = isContractEnded(shop);
                      return (
                        <tr
                          key={shop.id}
                          className={`group transition-colors duration-150 ${
                            ended ? 'bg-gray-50/70 text-gray-400' : 'hover:bg-gray-50/50'
                          }`}
                        >
                          <td
                            className={`py-3 sm:py-3.5 px-4 sm:px-6 font-semibold whitespace-nowrap ${
                              ended ? 'text-gray-400' : 'text-gray-900'
                            }`}
                          >
                            {shop.shopName}
                            {ended && (
                              <span className='ml-2 inline-block rounded-full bg-gray-200 text-gray-500 text-[10px] font-semibold px-2 py-0.5 align-middle'>
                                取引終了
                              </span>
                            )}
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right tabular-nums whitespace-nowrap'>
                            {shop.commissionRate}%
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                            {shop.closingDay || '−'}
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                            {shop.depositCycle || '−'}
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap tabular-nums'>
                            {shop.lastVisitedAt || '−'}
                          </td>
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                            <RowActionButton
                              variant='edit'
                              onClick={() =>
                                setDetailShop((current) =>
                                  current?.id === shop.id ? null : shop,
                                )
                              }
                            >
                              詳細を見る
                            </RowActionButton>
                          </td>
                          {isAdmin && (
                            <td
                              className={`sticky right-0 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150 ${
                                ended ? 'bg-gray-50' : 'bg-white group-hover:bg-gray-50'
                              }`}
                            >
                              <RowActions>
                                <RowActionButton
                                  variant='edit'
                                  onClick={() => openEditForm(shop)}
                                >
                                  編集
                                </RowActionButton>
                                <RowActionButton
                                  variant='delete'
                                  onClick={() => handleDelete(shop)}
                                >
                                  削除
                                </RowActionButton>
                              </RowActions>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            )}
          </div>

          {detailShop && (
            <ShopDetailPanel
              shop={detailShop}
              mergeTargetName={
                findMergeTargetShop(detailShop, shops)?.shopName ?? ''
              }
              onClose={() => setDetailShop(null)}
            />
          )}
        </>
      )}
    </section>
  );
}
