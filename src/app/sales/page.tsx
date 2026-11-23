'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Shop } from '@/lib/data/shops-repository';
import type { Sale, SaleInput } from '@/lib/data/sales-repository';
import type { Item } from '@/lib/data/items-repository';
import { useRole } from '@/lib/auth/role-context';
import { calcNetSalesAmount } from '@/lib/sales-commission';
import { findMergeTargetShop } from '@/lib/merged-shop-sales';
import { currentMonthInJst } from '@/lib/jst-date';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import HelpButton from '@/components/ui/helpButton';
import SalesCalculator, {
  mergeSoldItemsIntoMemo,
} from '@/components/sales/salesCalculator';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  longTextCellClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

// テキスト入力の共通スタイル。SHOPSページ（src/app/shops/page.tsx）とトーンを揃えている。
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

const formatYen = (v: number) => `¥${v.toLocaleString('ja-JP')}`;
const formatMonthLabel = (targetMonth: string) => {
  const [year, month] = targetMonth.split('-');
  return year && month ? `${year}年${Number(month)}月` : targetMonth;
};

function ShopSelect({
  shops,
  value,
  onChange,
}: {
  shops: Shop[];
  value: string;
  onChange: (shopId: string) => void;
}) {
  return (
    <div className='relative'>
      <select
        className={`${inputClass} appearance-none pr-9`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value=''>選択してください</option>
        {shops.map((shop) => (
          <option key={shop.id} value={shop.id}>
            {shop.shopName}
          </option>
        ))}
      </select>
      <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
    </div>
  );
}

type SaleFormState = {
  shopId: string;
  targetMonth: string;
  quantity: number;
  totalSales: number;
  otherExpenses: number;
  memo: string;
};

const emptyForm: SaleFormState = {
  shopId: '',
  targetMonth: currentMonthInJst(),
  quantity: 0,
  totalSales: 0,
  otherExpenses: 0,
  memo: '',
};

export default function SalesPage() {
  const { isAdmin } = useRole();
  const [shops, setShops] = useState<Shop[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [form, setForm] = useState<SaleFormState>(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // 対象月での絞り込み。'' は「すべて」を表す。一覧の対象月表記を都度繰り返さずに
  // 済むよう、初回読み込み時にデータが持つ最新の対象月を自動選択する
  // （以後はユーザー操作を優先し、再読み込みのたびには上書きしない）。
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const defaultMonthApplied = useRef(false);

  const applyDefaultMonth = (loadedSales: Sale[]) => {
    if (defaultMonthApplied.current) return;
    const latest = loadedSales[0]?.targetMonth;
    if (latest) {
      setSelectedMonth(latest);
      defaultMonthApplied.current = true;
    }
  };

  const loadAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [shopsRes, salesRes, itemsRes] = await Promise.all([
        fetch('/api/shops').then((r) => r.json()),
        fetch('/api/sales').then((r) => r.json()),
        fetch('/api/items').then((r) => r.json()),
      ]);
      if (!shopsRes.ok)
        throw new Error(shopsRes.message ?? '店舗一覧の取得に失敗しました。');
      if (!salesRes.ok)
        throw new Error(salesRes.message ?? '売上一覧の取得に失敗しました。');
      if (!itemsRes.ok)
        throw new Error(itemsRes.message ?? '商品一覧の取得に失敗しました。');
      setShops(shopsRes.shops);
      setSales(salesRes.sales);
      setItems(itemsRes.items);
      applyDefaultMonth(salesRes.sales);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'データの取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する（shops/page.tsx と同じ方針）。
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/shops').then((r) => r.json()),
      fetch('/api/sales').then((r) => r.json()),
      fetch('/api/items').then((r) => r.json()),
    ])
      .then(([shopsRes, salesRes, itemsRes]) => {
        if (cancelled) return;
        if (!shopsRes.ok)
          throw new Error(shopsRes.message ?? '店舗一覧の取得に失敗しました。');
        if (!salesRes.ok)
          throw new Error(salesRes.message ?? '売上一覧の取得に失敗しました。');
        if (!itemsRes.ok)
          throw new Error(itemsRes.message ?? '商品一覧の取得に失敗しました。');
        setShops(shopsRes.shops);
        setSales(salesRes.sales);
        setItems(itemsRes.items);
        applyDefaultMonth(salesRes.sales);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : 'データの取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 対象月一覧（新しい順）。sales は targetMonth の降順で返ってくるため、
  // 重複を除きつつ順序をそのまま活かす。
  const months = useMemo(
    () => Array.from(new Set(sales.map((s) => s.targetMonth))),
    [sales],
  );

  const shopOf = (shopId: string) => shops.find((s) => s.id === shopId);
  const shopName = (shopId: string) => shopOf(shopId)?.shopName ?? shopId;

  // 選択中の店舗の手数料率と入力中の諸経費で計算した手取り額のプレビュー（入力フォーム用。decisions/54）。
  // 店舗未選択・売上金額未入力の間は算出しない。
  const selectedShop = shopOf(form.shopId);
  // 売上金額を他の店舗にまとめて入力する店舗（店舗B→店舗A）を選んでいる場合のまとめ先。
  // このときは金額（売上金額・諸経費）の欄を出さず、個数とメモだけを記録する（decisions/54）
  const selectedMergeTarget = findMergeTargetShop(selectedShop, shops);
  // まとめられた店舗の記録は金額を0で保存するが、まとめ先を設定する前に金額ありで登録した
  // 過去の記録を編集するときは、その金額を消さずにそのまま残す（TOPではまとめ先に合算される）
  const editingSale = sales.find((s) => s.id === editingSaleId);
  const keptAmounts =
    selectedMergeTarget && editingSale?.shopId === form.shopId
      ? {
          totalSales: editingSale.totalSales,
          otherExpenses: editingSale.otherExpenses,
        }
      : { totalSales: 0, otherExpenses: 0 };
  const netPreview =
    selectedShop && !selectedMergeTarget && form.totalSales > 0
      ? calcNetSalesAmount(
          form.totalSales,
          selectedShop.commissionRate,
          form.otherExpenses,
        )
      : null;

  const visibleSales =
    selectedMonth === ''
      ? sales
      : sales.filter((s) => s.targetMonth === selectedMonth);

  const closeForm = () => {
    setShowForm(false);
    setEditingSaleId(null);
    setForm(emptyForm);
    setSubmitError(null);
  };

  const openCreateForm = () => {
    if (showForm && !editingSaleId) {
      closeForm();
      return;
    }
    setEditingSaleId(null);
    setForm({ ...emptyForm, targetMonth: currentMonthInJst() });
    setSubmitError(null);
    setShowForm(true);
  };

  const openEditForm = (sale: Sale) => {
    setEditingSaleId(sale.id);
    setForm({
      shopId: sale.shopId,
      targetMonth: sale.targetMonth,
      quantity: sale.quantity,
      totalSales: sale.totalSales,
      otherExpenses: sale.otherExpenses,
      memo: sale.memo,
    });
    setSubmitError(null);
    setShowForm(true);
  };

  // 1店舗・1対象月につき1件が原則のため、新規登録時に同じ組み合わせの記録が
  // 既にあれば、二重登録に気づけるよう警告を出す（入力自体はブロックしない）。
  const duplicateSale = sales.find(
    (s) =>
      s.id !== editingSaleId &&
      s.shopId === form.shopId &&
      s.targetMonth === form.targetMonth,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.shopId) {
      setSubmitError('店舗は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const input: SaleInput = {
        shopId: form.shopId,
        targetMonth: form.targetMonth,
        quantity: form.quantity,
        // まとめられた店舗の金額は、まとめ先の記録に入力するため0で保存する（過去の記録の金額は残す。decisions/54）
        totalSales: selectedMergeTarget
          ? keptAmounts.totalSales
          : form.totalSales,
        otherExpenses: selectedMergeTarget
          ? keptAmounts.otherExpenses
          : form.otherExpenses,
        memo: form.memo,
      };
      const url = editingSaleId ? `/api/sales/${editingSaleId}` : '/api/sales';
      const method = editingSaleId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '保存に失敗しました。');
      closeForm();
      await loadAll();
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : '保存に失敗しました。',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (sale: Sale) => {
    if (
      !window.confirm(
        `${shopName(sale.shopId)}・${formatMonthLabel(sale.targetMonth)}の売上記録を削除しますか？`,
      )
    )
      return;
    setActionError(null);
    try {
      const res = await fetch(`/api/sales/${sale.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await loadAll();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  // フォームを開いている間は一覧を隠してフォームだけを出す（decisions/45）
  const isFormOpen = isAdmin && showForm;
  useScrollToTopOnOpen(isFormOpen);

  return (
    <section className='space-y-5 sm:space-y-6'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            売上
            <HelpButton text='日々の売上実績（店舗の売上）の直接入力と、これまでの履歴。イベントでの売上は、イベントページの各イベントの「編集」から記録します' />
          </h2>
        </div>
        {isAdmin && (
          <button
            type='button'
            onClick={openCreateForm}
            className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
          >
            {showForm && !editingSaleId ? '閉じる' : '＋ 売上を記録'}
          </button>
        )}
      </div>

      {isFormOpen && (
        <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-5'>
          <form onSubmit={handleSubmit} className='space-y-4'>
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <Field label='店舗' required>
                <ShopSelect
                  shops={shops}
                  value={form.shopId}
                  onChange={(shopId) => setForm((f) => ({ ...f, shopId }))}
                />
              </Field>
              <Field
                label='対象月'
                help='店舗・対象月ごとの合計を記録します（正確な販売日や商品までは特定できなくても構いません）'
                required
              >
                <input
                  type='month'
                  className={inputClass}
                  value={form.targetMonth}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, targetMonth: e.target.value }))
                  }
                />
              </Field>
              <Field label='個数（月）'>
                <input
                  type='number'
                  min={0}
                  step='1'
                  className={inputClass}
                  value={form.quantity === 0 ? '' : form.quantity}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      quantity: Number(e.target.value) || 0,
                    }))
                  }
                />
              </Field>
              {selectedMergeTarget ? (
                <p className='sm:col-span-2 text-xs text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2'>
                  {selectedShop?.shopName}の売上金額・諸経費は、
                  <span className='font-semibold text-gray-700'>
                    {selectedMergeTarget.shopName}
                  </span>
                  の記録にまとめて入力します。ここでは個数とメモ（売れた商品）だけを記録してください。
                  {keptAmounts.totalSales !== 0 &&
                    `（以前に入力した売上金額${formatYen(keptAmounts.totalSales)}は、そのまま残して保存します）`}
                </p>
              ) : (
                <>
                  <Field
                    label='売上金額（円・手数料が引かれる前）'
                    help='店舗から報告された、手数料が引かれる前の金額を入力してください'
                    required
                  >
                    <input
                      type='number'
                      className={inputClass}
                      value={form.totalSales === 0 ? '' : form.totalSales}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          totalSales: Number(e.target.value) || 0,
                        }))
                      }
                    />
                    {/* 入力中の金額から手数料・諸経費を引いた額のプレビューは、入力の確認に使うため見えるまま残す（decisions/49, 54） */}
                    {netPreview !== null && selectedShop && (
                      <p className='text-xs text-gray-400 mt-1'>
                        一覧には手数料{selectedShop.commissionRate}%
                        {form.otherExpenses > 0 &&
                          `と諸経費${formatYen(form.otherExpenses)}`}
                        を引いた
                        <span className='font-semibold text-gray-600'>
                          {' '}
                          {formatYen(netPreview)}
                        </span>
                        と表示されます。
                      </p>
                    )}
                  </Field>
                  <Field
                    label='諸経費（円）'
                    help='バーコードシール代など。一覧の売上金額からは差し引いて表示します'
                  >
                    <input
                      type='number'
                      className={inputClass}
                      value={form.otherExpenses === 0 ? '' : form.otherExpenses}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          otherExpenses: Number(e.target.value) || 0,
                        }))
                      }
                    />
                  </Field>
                </>
              )}
            </div>

            <SalesCalculator
              items={items}
              onApply={({ quantity, soldItemsText }) =>
                setForm((f) => ({
                  ...f,
                  quantity,
                  memo: mergeSoldItemsIntoMemo(f.memo, soldItemsText),
                }))
              }
            />

            <Field label='メモ'>
              <textarea
                className={`${inputClass} min-h-24 resize-y`}
                value={form.memo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, memo: e.target.value }))
                }
              />
            </Field>

            {duplicateSale && (
              <p className='text-sm text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex flex-wrap items-center gap-2'>
                {shopName(duplicateSale.shopId)}・
                {formatMonthLabel(duplicateSale.targetMonth)}
                の記録は既に登録されています（1店舗・1対象月につき1件が原則です）。
                <button
                  type='button'
                  onClick={() => openEditForm(duplicateSale)}
                  className='font-semibold underline underline-offset-2 hover:text-amber-900'
                >
                  その記録を編集する
                </button>
              </p>
            )}

            {submitError && (
              <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
                {submitError}
              </p>
            )}

            <div className='flex justify-end gap-2'>
              {editingSaleId && (
                <button
                  type='button'
                  onClick={closeForm}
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
                  : editingSaleId
                    ? '更新する'
                    : 'この内容を記録する'}
              </button>
            </div>
          </form>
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
            <div className='p-3.5 sm:p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2'>
              <h3 className='text-sm font-bold text-gray-800'>売上履歴（月）</h3>
              <div className='flex items-center gap-2'>
                {months.length > 0 && (
                  <div className='relative'>
                    <select
                      className='rounded-lg border border-gray-200 pl-2.5 pr-8 py-1.5 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors appearance-none'
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                    >
                      <option value=''>すべての月</option>
                      {months.map((m) => (
                        <option key={m} value={m}>
                          {formatMonthLabel(m)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className='pointer-events-none absolute right-2.25 top-1/2 size-3.5 -translate-y-1/2 text-gray-400' />
                  </div>
                )}
                <span className='text-xs text-gray-400'>
                  {visibleSales.length}件
                </span>
              </div>
            </div>

            {isLoading ? (
              <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
            ) : loadError ? (
              <p className='p-6 text-sm text-red-600'>{loadError}</p>
            ) : visibleSales.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                {sales.length === 0
                  ? 'まだ売上が記録されていません。「＋ 売上を記録」から追加してください。'
                  : 'この月の売上はまだ記録されていません。'}
              </p>
            ) : (
              <TableScroll className='max-h-150'>
                <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                  <thead className={tableHeadClass}>
                    <tr>
                      {selectedMonth === '' && (
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                          対象月
                        </th>
                      )}
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        店舗
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-gray-900'>
                        個数（個）
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-gray-900'>
                        売上金額（円）
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-gray-900'>
                        <span className='inline-flex items-center gap-1'>
                          諸経費（円）
                          <HelpButton text='バーコードシール代など。売上金額からは差し引いて表示しています' />
                        </span>
                      </th>
                      <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                        メモ
                      </th>
                      {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する（イベント一覧と同じ） */}
                      {isAdmin && (
                        <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                          操作
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className='divide-y divide-gray-100 bg-white'>
                    {visibleSales.map((sale) => {
                      const shop = shopOf(sale.shopId);
                      // まとめられた店舗（店舗B）の記録は金額がまとめ先に入っているため、
                      // 金額欄には「〇〇に合算」と出す。過去に金額ありで登録した記録は、
                      // TOPの集計と同じくまとめ先の手数料率で計算して合わせて表示する（decisions/54）
                      const mergeTarget = findMergeTargetShop(shop, shops);
                      const rateShop = mergeTarget ?? shop;
                      const hasAmount =
                        sale.totalSales !== 0 || sale.otherExpenses !== 0;
                      const netAmount = calcNetSalesAmount(
                        sale.totalSales,
                        rateShop?.commissionRate ?? 0,
                        sale.otherExpenses,
                      );
                      return (
                      <tr
                        key={sale.id}
                        className='group hover:bg-gray-50/50 transition-colors duration-150'
                      >
                        {selectedMonth === '' && (
                          <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold text-gray-900 whitespace-nowrap tabular-nums'>
                            {sale.targetMonth}
                          </td>
                        )}
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                          {shopName(sale.shopId)}
                        </td>
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right tabular-nums'>
                          {sale.quantity || '−'}
                        </td>
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right tabular-nums whitespace-nowrap'>
                          {mergeTarget && !hasAmount ? (
                            <p className='text-xs text-gray-400'>
                              {mergeTarget.shopName}に合算
                            </p>
                          ) : (
                            <>
                              <p className='font-semibold text-gray-900'>
                                {formatYen(netAmount)}
                              </p>
                              {rateShop && (
                                <p className='text-xs text-gray-400 font-normal'>
                                  {formatYen(sale.totalSales)} − 手数料{rateShop.commissionRate}%
                                  {sale.otherExpenses > 0 &&
                                    ` − 諸経費${formatYen(sale.otherExpenses)}`}
                                </p>
                              )}
                              {mergeTarget && (
                                <p className='text-xs text-gray-400 font-normal'>
                                  （{mergeTarget.shopName}に合算）
                                </p>
                              )}
                            </>
                          )}
                        </td>
                        <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right tabular-nums whitespace-nowrap'>
                          {sale.otherExpenses ? formatYen(sale.otherExpenses) : '−'}
                        </td>
                        <td className={`py-3 sm:py-3.5 px-4 sm:px-6 ${longTextCellClass}`}>
                          <ExpandableText text={sale.memo} />
                        </td>
                        {isAdmin && (
                          <td className={`sticky right-0 bg-white group-hover:bg-gray-50 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150`}>
                            <RowActions>
                              <RowActionButton
                                variant='edit'
                                onClick={() => openEditForm(sale)}
                              >
                                編集
                              </RowActionButton>
                              <RowActionButton
                                variant='delete'
                                onClick={() => handleDelete(sale)}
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
        </>
      )}
    </section>
  );
}
