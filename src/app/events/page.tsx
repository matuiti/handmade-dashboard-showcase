'use client';

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useSearchParams } from 'next/navigation';
import type { Event, EventInput } from '@/lib/data/events-repository';
import type { Item } from '@/lib/data/items-repository';
import type {
  EventImage,
  EventImageLineInput,
} from '@/lib/data/event-images-repository';
import { useScrollToTopOnOpen } from '@/lib/use-scroll-to-top-on-open';
import { useRole } from '@/lib/auth/role-context';
import { calcEventNetSalesAmount } from '@/lib/sales-commission';
import { currentMonthInJst, datesInRange, todayInJst } from '@/lib/jst-date';
import HelpButton from '@/components/ui/helpButton';
import SalesCalculator, {
  mergeSoldItemsIntoMemo,
} from '@/components/sales/salesCalculator';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

// shops/page.tsx・items/page.tsx とトーンを揃えたスタイル定義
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

// イベントの売上（decisions/53）が記録済みかどうか。売上金額の有無で判定する
// （0円は「売上0円」として記録済み扱い）。
function hasSalesRecord(event: Event): boolean {
  return event.salesAmount !== null;
}

function isEventEnded(event: Event): boolean {
  if (!event.endDate) return false;
  return event.endDate < todayInJst();
}

// 一覧表のイベント名・場所の列。PC幅でも「詳細を見る」まで横スクロールせずに見えるよう、
// 1行に収めず最低幅を確保した上で折り返す（decisions/51の長文列の考え方に合わせる）
const eventTextCellClass = 'min-w-36 max-w-56';

function periodLabel(event: Event): string {
  if (!event.startDate) return '';
  return event.startDate === event.endDate
    ? event.startDate
    : `${event.startDate} 〜 ${event.endDate}`;
}

// --- 月表示カレンダー ---
// react-day-picker等の新規ライブラリ導入は見送り、既存のTailwindスタイルだけで
// 完結する自作の月グリッドにした（イベント日に印を付けて一覧のフィルタに使う程度の
// シンプルな用途のため）。
function MiniCalendar({
  events,
  selectedDate,
  onSelectDate,
}: {
  events: Event[];
  selectedDate: string | null;
  onSelectDate: (date: string | null) => void;
}) {
  const [initialYear, initialMonth] = currentMonthInJst().split('-').map(Number);
  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth); // 1-12

  const eventDaysSet = useMemo(() => {
    const set = new Set<string>();
    events.forEach((event) => {
      if (!event.startDate || !event.endDate) return;
      datesInRange(event.startDate, event.endDate).forEach((date) => set.add(date));
    });
    return set;
  }, [events]);

  const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) =>
        `${viewYear}-${String(viewMonth).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
    ),
  ];

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth() + 1);
  };

  const today = todayInJst();

  return (
    <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6'>
      <div className='flex items-center justify-between mb-3'>
        <button
          type='button'
          onClick={() => shiftMonth(-1)}
          className='rounded-lg px-2.5 py-1 text-sm text-gray-500 hover:bg-gray-100 transition-colors'
        >
          ‹
        </button>
        <p className='text-sm font-bold text-gray-800'>
          {viewYear}年{viewMonth}月
        </p>
        <button
          type='button'
          onClick={() => shiftMonth(1)}
          className='rounded-lg px-2.5 py-1 text-sm text-gray-500 hover:bg-gray-100 transition-colors'
        >
          ›
        </button>
      </div>
      <div className='grid grid-cols-7 gap-1 text-center text-[11px] text-gray-400 mb-1'>
        {['日', '月', '火', '水', '木', '金', '土'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className='grid grid-cols-7 gap-1'>
        {cells.map((date, i) => {
          if (!date) return <div key={`blank-${i}`} />;
          const hasEvent = eventDaysSet.has(date);
          const isToday = date === today;
          const isSelected = date === selectedDate;
          return (
            <button
              key={date}
              type='button'
              onClick={() => onSelectDate(isSelected ? null : date)}
              className={`relative aspect-square rounded-lg text-xs flex items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-brand-600 text-white font-semibold'
                  : isToday
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              {Number(date.slice(-2))}
              {hasEvent && (
                <span
                  className={`absolute bottom-1 size-1 rounded-full ${
                    isSelected ? 'bg-white' : 'bg-brand-500'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
      {selectedDate && (
        <button
          type='button'
          onClick={() => onSelectDate(null)}
          className='mt-3 text-xs font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          絞り込みを解除
        </button>
      )}
    </div>
  );
}

// 一覧表からトグル開閉で開く詳細パネル（decisions/12踏襲）。画像ギャラリー・
// 画像ごとのメモをここで見せる。編集は一覧表の「編集」ボタンから別フォームで行うため、
// このパネル自体は読み取り専用。
function EventDetailPanel({
  event,
  images,
  onClose,
}: {
  event: Event;
  images: EventImage[];
  onClose: () => void;
}) {
  return (
    <div className='bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-4'>
      <div className='flex items-start justify-between gap-4'>
        <div>
          <h3 className='text-sm font-bold text-gray-800'>
            {event.name} の詳細情報
          </h3>
          <p className='text-xs text-gray-400 mt-0.5'>{periodLabel(event)}</p>
        </div>
        <button
          type='button'
          onClick={onClose}
          className='shrink-0 text-xs font-semibold text-gray-400 hover:text-gray-600 transition-colors'
        >
          閉じる
        </button>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-2 gap-3'>
        <dl className='bg-ocean-50/70 rounded-lg border border-ocean-100 p-3 sm:p-4 space-y-2'>
          <p className='text-xs font-semibold text-ocean-700 mb-1'>会場情報</p>
          <div className='flex items-baseline gap-2'>
            <dt className='shrink-0 w-16 text-xs text-gray-400'>場所</dt>
            <dd className='text-sm text-gray-700'>{event.where || '−'}</dd>
          </div>
          <div className='flex items-baseline gap-2'>
            <dt className='shrink-0 w-16 text-xs text-gray-400'>連絡先</dt>
            <dd className='text-sm text-gray-700'>
              {event.venueContact || '−'}
            </dd>
          </div>
        </dl>
        <dl className='bg-leaf-50 rounded-lg border border-leaf-100 p-3 sm:p-4 space-y-2'>
          <p className='text-xs font-semibold text-leaf-700 mb-1'>
            先方担当者情報
          </p>
          <div className='flex items-baseline gap-2'>
            <dt className='shrink-0 w-16 text-xs text-gray-400'>担当者</dt>
            <dd className='text-sm text-gray-700'>
              {event.personInCharge || '−'}
            </dd>
          </div>
          <div className='flex items-baseline gap-2'>
            <dt className='shrink-0 w-16 text-xs text-gray-400'>連絡先</dt>
            <dd className='text-sm text-gray-700'>
              {event.personContact || '−'}
            </dd>
          </div>
        </dl>
      </div>

      <dl className='bg-brand-50/60 rounded-lg border border-brand-100 p-3 sm:p-4 space-y-2'>
        <p className='text-xs font-semibold text-brand-700 mb-1'>売上</p>
        {hasSalesRecord(event) ||
        event.salesQuantity !== null ||
        event.salesExpenses !== null ? (
          <div className='flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:gap-x-10'>
            <div className='flex items-baseline gap-2'>
              <dt className='shrink-0 w-16 sm:w-auto text-xs text-gray-400'>売上金額</dt>
              {/* 表示する売上金額は諸経費を差し引いた額（decisions/54）。差し引いた場合は内訳を添える */}
              <dd className='text-sm font-semibold text-gray-900 tabular-nums'>
                {event.salesAmount !== null ? (
                  <>
                    {formatYen(
                      calcEventNetSalesAmount(event.salesAmount, event.salesExpenses) ?? 0,
                    )}
                    {(event.salesExpenses ?? 0) > 0 && (
                      <span className='block sm:inline sm:ml-1.5 text-xs text-gray-400 font-normal whitespace-nowrap'>
                        （{formatYen(event.salesAmount)} − 諸経費
                        {formatYen(event.salesExpenses ?? 0)}）
                      </span>
                    )}
                  </>
                ) : (
                  '未記録'
                )}
              </dd>
            </div>
            <div className='flex items-baseline gap-2'>
              <dt className='shrink-0 w-16 sm:w-auto text-xs text-gray-400'>個数</dt>
              <dd className='text-sm text-gray-700 tabular-nums'>
                {event.salesQuantity !== null ? `${event.salesQuantity}個` : '−'}
              </dd>
            </div>
            <div className='flex items-baseline gap-2'>
              <dt className='shrink-0 w-16 sm:w-auto text-xs text-gray-400'>諸経費</dt>
              <dd className='text-sm text-gray-700 tabular-nums'>
                {event.salesExpenses !== null ? formatYen(event.salesExpenses) : '−'}
              </dd>
            </div>
          </div>
        ) : (
          <p className='text-sm text-gray-400'>
            {isEventEnded(event)
              ? 'まだ売上が記録されていません。'
              : 'イベント終了後に記録します。'}
          </p>
        )}
      </dl>

      {event.memo && (
        <div className='space-y-1'>
          <p className={labelClass}>メモ</p>
          <ExpandableText
            text={event.memo}
            lines={3}
            className='text-sm text-gray-700 bg-gray-50 rounded-lg border border-gray-100 p-3'
          />
        </div>
      )}

      <div className='space-y-2'>
        <p className={labelClass}>画像（{images.length}枚）</p>
        {images.length === 0 ? (
          <p className='text-xs text-gray-400'>まだ画像が登録されていません。</p>
        ) : (
          <div className='grid grid-cols-2 sm:grid-cols-3 gap-3'>
            {images.map((image) => (
              <div key={image.id} className='space-y-1'>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt=''
                  className='w-full aspect-square rounded-lg object-cover border border-gray-200'
                />
                {image.memo && (
                  <ExpandableText
                    text={image.memo}
                    className='text-xs text-gray-500'
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// フォーム内で画像を複数枚扱うためのローカル状態。key はReactのリスト用の一時ID
// （保存時にサーバー側でEventImage.idが別途採番される）。
type ImageFormItem = {
  key: string;
  url: string; // 既にアップロード済みのURL（新規追加でまだアップロード前なら空文字）
  file: File | null; // 選択したが未保存のファイル（保存時にまとめてアップロードする）
  memo: string;
};

function imageLineFromExisting(image: EventImage): ImageFormItem {
  return {
    key: image.id,
    url: image.url,
    file: null,
    memo: image.memo,
  };
}

// イベント画像の管理欄。商品サムネイル（ThumbnailField、decisions/23）と同じく、
// ファイル選択時点ではDriveへアップロードせずローカルプレビューのみに留め、
// 実際のアップロードはフォーム保存時にまとめて行う（キャンセル時にDriveへ画像だけ
// 残ってしまうのを避けるため）。
function EventImagesField({
  images,
  onChange,
}: {
  images: ImageFormItem[];
  onChange: (images: ImageFormItem[]) => void;
}) {
  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const added: ImageFormItem[] = Array.from(files).map((file) => ({
      key: crypto.randomUUID(),
      url: '',
      file,
      memo: '',
    }));
    onChange([...images, ...added]);
  };

  const updateImage = (key: string, patch: Partial<ImageFormItem>) => {
    onChange(images.map((img) => (img.key === key ? { ...img, ...patch } : img)));
  };

  const removeImage = (key: string) => {
    onChange(images.filter((img) => img.key !== key));
  };

  return (
    <div className='space-y-3'>
      <div className='flex items-center justify-between'>
        <p className={labelClass}>画像（複数枚可、画像ごとにメモを残せます）</p>
        <label className='text-xs font-semibold text-ocean-600 hover:text-ocean-800 transition-colors cursor-pointer'>
          ＋ 画像を追加
          <input
            type='file'
            accept='image/png,image/jpeg,image/webp,image/gif'
            multiple
            className='hidden'
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {images.length === 0 ? (
        <p className='text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2'>
          まだ画像がありません（未設定でも登録可）。
        </p>
      ) : (
        <div className='space-y-3'>
          {images.map((img) => (
            <ImageFormRow
              key={img.key}
              image={img}
              onMemoChange={(memo) => updateImage(img.key, { memo })}
              onRemove={() => removeImage(img.key)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ImageFormRow({
  image,
  onMemoChange,
  onRemove,
}: {
  image: ImageFormItem;
  onMemoChange: (memo: string) => void;
  onRemove: () => void;
}) {
  const previewUrl = useMemo(
    () => (image.file ? URL.createObjectURL(image.file) : null),
    [image.file],
  );
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);
  const displayUrl = previewUrl ?? image.url;

  return (
    <div className='flex flex-wrap items-start gap-3 bg-gray-50 rounded-lg px-3 py-2.5'>
      {displayUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={displayUrl}
          alt=''
          className='size-16 rounded-lg object-cover border border-gray-200 shrink-0'
        />
      ) : (
        <div className='size-16 rounded-lg bg-white border border-dashed border-gray-200 shrink-0' />
      )}
      <div className='flex-1 min-w-40 space-y-1.5'>
        <textarea
          className={`${inputClass} bg-white min-h-10 resize-y text-xs`}
          value={image.memo}
          onChange={(e) => onMemoChange(e.target.value)}
          placeholder='この画像に関するメモ（任意）'
        />
        <div className='flex items-center gap-3'>
          <button
            type='button'
            onClick={onRemove}
            className='text-xs text-red-600 hover:text-red-800 transition-colors'
          >
            削除
          </button>
        </div>
      </div>
    </div>
  );
}

type EventFormState = {
  name: string;
  startDate: string;
  endDate: string;
  where: string;
  venueContact: string;
  personInCharge: string;
  personContact: string;
  memo: string;
  // 売上は空欄（未記録）と0を区別するため、入力中は文字列で持つ（''＝未記録）
  salesAmount: string;
  salesQuantity: string;
  salesExpenses: string;
};

const emptyEventForm: EventFormState = {
  name: '',
  startDate: '',
  endDate: '',
  where: '',
  venueContact: '',
  personInCharge: '',
  personContact: '',
  memo: '',
  salesAmount: '',
  salesQuantity: '',
  salesExpenses: '',
};

const toSalesField = (value: number | null) =>
  value === null ? '' : String(value);
const fromSalesField = (value: string) =>
  value.trim() === '' ? null : Number(value);

// イベントの登録・編集フォーム。新規登録・既存イベントの編集の両方をこの1コンポーネントで扱う
// （editingEventがあれば編集モード）。画像もこの中でまとめて編集する。
function EventForm({
  editingEvent,
  initialImages,
  onSaved,
  onCancel,
}: {
  editingEvent: Event | null;
  initialImages: ImageFormItem[];
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<EventFormState>(
    editingEvent
      ? {
          name: editingEvent.name,
          startDate: editingEvent.startDate,
          endDate: editingEvent.endDate,
          where: editingEvent.where,
          venueContact: editingEvent.venueContact,
          personInCharge: editingEvent.personInCharge,
          personContact: editingEvent.personContact,
          memo: editingEvent.memo,
          salesAmount: toSalesField(editingEvent.salesAmount),
          salesQuantity: toSalesField(editingEvent.salesQuantity),
          salesExpenses: toSalesField(editingEvent.salesExpenses),
        }
      : emptyEventForm,
  );
  const [images, setImages] = useState<ImageFormItem[]>(initialImages);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // 売上入力の「商品から入力する」電卓用。取得に失敗しても電卓が空になるだけなので、
  // フォーム自体の保存は妨げない
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/items')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.ok) setItems(data.items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setSubmitError('イベント名は必須です。');
      return;
    }
    if (!form.startDate || !form.endDate) {
      setSubmitError('開催期間（開始日・終了日）は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // 新規に選択された画像だけをここでアップロードし、URLを確定させる
      // （キャンセル時にDriveへ画像だけ残ってしまうのを避けるため、保存確定時にまとめて行う）
      const imageLines: EventImageLineInput[] = [];
      for (const img of images) {
        let url = img.url;
        if (img.file) {
          const uploadFormData = new FormData();
          uploadFormData.append('file', img.file);
          const uploadRes = await fetch('/api/events/images', {
            method: 'POST',
            body: uploadFormData,
          });
          const uploadData = await uploadRes.json();
          if (!uploadData.ok)
            throw new Error(
              uploadData.message ?? '画像のアップロードに失敗しました。',
            );
          url = uploadData.url;
        }
        imageLines.push({ url, memo: img.memo });
      }

      const input: EventInput = {
        ...form,
        salesAmount: fromSalesField(form.salesAmount),
        salesQuantity: fromSalesField(form.salesQuantity),
        salesExpenses: fromSalesField(form.salesExpenses),
      };
      const url = editingEvent
        ? `/api/events/${editingEvent.id}`
        : '/api/events';
      const method = editingEvent ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...input, images: imageLines }),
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
      <Field label='イベント名' required>
        <input
          className={inputClass}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          placeholder='例: ハンドメイドマルシェ in 福岡'
        />
      </Field>

      <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
        <Field label='開始日' required>
          <input
            type='date'
            className={inputClass}
            value={form.startDate}
            onChange={(e) => {
              const newStart = e.target.value;
              setForm((f) => ({
                ...f,
                startDate: newStart,
                endDate: !f.endDate || f.endDate === f.startDate ? newStart : f.endDate,
              }));
            }}
          />
        </Field>
        <Field label='終了日（単日開催は開始日と同じ）' required>
          <input
            type='date'
            className={inputClass}
            value={form.endDate}
            onChange={(e) =>
              setForm((f) => ({ ...f, endDate: e.target.value }))
            }
          />
        </Field>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
        <div className='bg-gray-50 rounded-lg border border-gray-100 p-3 sm:p-4 space-y-3'>
          <p className={labelClass}>会場情報</p>
          <Field label='場所'>
            <input
              className={inputClass}
              value={form.where}
              onChange={(e) =>
                setForm((f) => ({ ...f, where: e.target.value }))
              }
              placeholder='例: 福岡国際センター'
            />
          </Field>
          <Field label='会場の連絡先'>
            <input
              className={inputClass}
              value={form.venueContact}
              onChange={(e) =>
                setForm((f) => ({ ...f, venueContact: e.target.value }))
              }
              placeholder='例: 会場の電話番号など'
            />
          </Field>
        </div>
        <div className='bg-gray-50/50 rounded-lg border border-gray-100 p-3 sm:p-4 space-y-3'>
          <p className={labelClass}>先方担当者情報</p>
          <Field label='先方担当者名'>
            <input
              className={inputClass}
              value={form.personInCharge}
              onChange={(e) =>
                setForm((f) => ({ ...f, personInCharge: e.target.value }))
              }
              placeholder='例: 主催者側の窓口担当者名'
            />
          </Field>
          <Field label='先方担当者の連絡先'>
            <input
              className={inputClass}
              value={form.personContact}
              onChange={(e) =>
                setForm((f) => ({ ...f, personContact: e.target.value }))
              }
              placeholder='例: 主催者メール・電話番号など（任意）'
            />
          </Field>
        </div>
      </div>

      <div className='bg-brand-50/40 rounded-lg border border-brand-100 p-3 sm:p-4 space-y-3'>
        <p className={`${labelClass} flex items-center gap-1`}>
          売上（イベント終了後にまとめて記録）
          <HelpButton text='複数日開催でも合計だけで構いません。売上がなかった場合は0と入力してください（空欄のままだと「未記録」として扱います）' />
        </p>
        <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
          <Field
            label='売上金額（円）'
            help='会場で売れた金額の合計。販売手数料はないため、諸経費だけを差し引いて手取りとして扱います'
          >
            <input
              type='number'
              min={0}
              className={`${inputClass} bg-white`}
              value={form.salesAmount}
              onChange={(e) =>
                setForm((f) => ({ ...f, salesAmount: e.target.value }))
              }
            />
          </Field>
          <Field label='個数'>
            <input
              type='number'
              min={0}
              step='1'
              className={`${inputClass} bg-white`}
              value={form.salesQuantity}
              onChange={(e) =>
                setForm((f) => ({ ...f, salesQuantity: e.target.value }))
              }
            />
          </Field>
          <Field
            label='諸経費（円）'
            help='出展料など。ざっくりで構いません（一覧・TOPの売上金額からは差し引いて表示します）'
          >
            <input
              type='number'
              min={0}
              className={`${inputClass} bg-white`}
              value={form.salesExpenses}
              onChange={(e) =>
                setForm((f) => ({ ...f, salesExpenses: e.target.value }))
              }
            />
          </Field>
        </div>
        <SalesCalculator
          items={items}
          onApply={({ quantity, soldItemsText }) =>
            setForm((f) => ({
              ...f,
              salesQuantity: String(quantity),
              memo: mergeSoldItemsIntoMemo(f.memo, soldItemsText),
            }))
          }
        />
      </div>

      <div className='border-t border-gray-100 pt-4'>
        <EventImagesField images={images} onChange={setImages} />
      </div>

      <Field label='メモ' help='出展方法・当日の記録・反省点など'>
        <textarea
          className={`${inputClass} min-h-24 resize-y`}
          value={form.memo}
          onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
          placeholder='例: ワゴンブース2台。ポーチと財布を中心に平置き。／天候良く来客多数、ポーチが即完売。次回は在庫を増やす。'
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
          {isSubmitting ? '保存中…' : editingEvent ? '更新する' : '登録する'}
        </button>
      </div>
    </form>
  );
}

function EventsPageContent() {
  const { isAdmin } = useRole();
  const searchParams = useSearchParams();
  const [events, setEvents] = useState<Event[]>([]);
  const [images, setImages] = useState<EventImage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event | null>(null);
  const [editingImages, setEditingImages] = useState<ImageFormItem[]>([]);
  const [isEditLoading, setIsEditLoading] = useState(false);
  const [editLoadError, setEditLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [detailEvent, setDetailEvent] = useState<Event | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const detailPanelRef = useRef<HTMLDivElement | null>(null);

  const loadAll = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/events');
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '一覧の取得に失敗しました。');
      setEvents(data.events);
      setImages(data.images ?? []);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'データの取得に失敗しました。',
      );
    } finally {
      setIsLoading(false);
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する（shops/page.tsxと同じ方針）。
  // TOPカードクリック（/events?event=<id>）で来た場合、読み込んだ一覧から該当イベントを
  // 探して詳細パネルを自動で開く（decisions/35 の3）。
  useEffect(() => {
    let cancelled = false;
    fetch('/api/events')
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.ok) throw new Error(data.message ?? '一覧の取得に失敗しました。');
        const loadedEvents: Event[] = data.events;
        setEvents(loadedEvents);
        setImages(data.images ?? []);
        const eventId = searchParams.get('event');
        const target = eventId
          ? loadedEvents.find((event) => event.id === eventId)
          : null;
        if (target) setDetailEvent(target);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(
          error instanceof Error ? error.message : 'データの取得に失敗しました。',
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // 初回マウント時のみ実行する（searchParamsの変化で再フェッチはしない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!detailEvent) return;
    detailPanelRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  }, [detailEvent]);

  const openDetail = (event: Event) => {
    setDetailEvent((current) => (current?.id === event.id ? null : event));
  };

  const imagesForEvent = (eventId: string) =>
    images.filter((image) => image.eventId === eventId);

  const visibleEvents = selectedDate
    ? events.filter(
        (event) =>
          event.startDate <= selectedDate && selectedDate <= event.endDate,
      )
    : events;

  const openCreateForm = () => {
    setEditingEvent(null);
    setEditingImages([]);
    setShowCreateForm((v) => !v);
  };

  const openEditForm = async (event: Event) => {
    setShowCreateForm(false);
    setEditLoadError(null);
    setIsEditLoading(true);
    setEditingEvent(event);
    try {
      const res = await fetch(`/api/events/${event.id}`);
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? 'イベントの取得に失敗しました。');
      setEditingEvent(data.event);
      setEditingImages(
        (data.images as EventImage[]).map(imageLineFromExisting),
      );
    } catch (error) {
      setEditLoadError(
        error instanceof Error ? error.message : 'イベントの取得に失敗しました。',
      );
    } finally {
      setIsEditLoading(false);
    }
  };

  const closeForms = () => {
    setShowCreateForm(false);
    setEditingEvent(null);
    setEditingImages([]);
    setEditLoadError(null);
  };

  const handleSaved = async () => {
    closeForms();
    await loadAll();
  };

  const handleDelete = async (event: Event) => {
    if (
      !window.confirm(
        `「${event.name}」を削除しますか？（登録済みの画像も一緒に削除されます）`,
      )
    )
      return;
    setActionError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      if (detailEvent?.id === event.id) setDetailEvent(null);
      await loadAll();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : '削除に失敗しました。');
    }
  };

  // フォームを開いている間はカレンダー・一覧・詳細を隠してフォームだけを出す（decisions/45）
  const isFormOpen = isAdmin && (showCreateForm || editingEvent !== null);
  // 編集は画像等を読み込んでからフォームが出てページが伸びるため、読み込み完了後に先頭へ戻す
  // （読み込み中に戻すと、スマホではフォーム表示時に元の位置へ戻されてしまう）
  useScrollToTopOnOpen(isFormOpen && !isEditLoading);

  return (
    <div className='space-y-6 sm:space-y-8'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            イベント
            <HelpButton text='出展イベントの予定・詳細情報・当日の記録の管理' />
          </h2>
        </div>
        {isAdmin && (
          <button
            type='button'
            onClick={openCreateForm}
            className='shrink-0 rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
          >
            {showCreateForm ? '閉じる' : '＋ イベントを登録'}
          </button>
        )}
      </div>

      {isAdmin && showCreateForm && (
        <EventForm
          editingEvent={null}
          initialImages={[]}
          onSaved={handleSaved}
          onCancel={closeForms}
        />
      )}

      {isAdmin && editingEvent && (
        <div className='space-y-2'>
          <p className='text-sm font-semibold text-gray-900'>
            「{editingEvent.name}」を編集
          </p>
          {isEditLoading ? (
            <p className='p-6 text-sm text-gray-400 bg-white rounded-xl border border-gray-100'>
              読み込み中…
            </p>
          ) : editLoadError ? (
            <p className='p-6 text-sm text-red-600 bg-white rounded-xl border border-gray-100'>
              {editLoadError}
            </p>
          ) : (
            <EventForm
              editingEvent={editingEvent}
              initialImages={editingImages}
              onSaved={handleSaved}
              onCancel={closeForms}
            />
          )}
        </div>
      )}

      {!isFormOpen && (
        <>
          {actionError && (
            <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
              {actionError}
            </p>
          )}

          <div className='grid grid-cols-1 lg:grid-cols-[minmax(0,320px)_1fr] gap-4 sm:gap-6 items-start'>
            <div className='w-full max-w-md mx-auto lg:max-w-none lg:mx-0'>
              <MiniCalendar
                events={events}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
              />
            </div>

            <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
              {isLoading ? (
                <p className='p-6 text-sm text-gray-400'>読み込み中…</p>
              ) : loadError ? (
                <p className='p-6 text-sm text-red-600'>{loadError}</p>
              ) : visibleEvents.length === 0 ? (
                <p className='p-6 text-sm text-gray-400'>
                  {events.length === 0
                    ? 'まだイベントが登録されていません。「＋ イベントを登録」から追加してください。'
                    : 'この日のイベントはありません。'}
                </p>
              ) : (
                <TableScroll className='max-h-150'>
                  <table className='w-full text-left text-sm text-gray-500 border-collapse'>
                    <thead className={tableHeadClass}>
                      <tr>
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                          イベント名
                        </th>
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                          開催期間
                        </th>
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                          詳細情報
                        </th>
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-gray-900'>
                          売上金額（円）
                        </th>
                        <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                          場所
                        </th>
                        {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する */}
                        {isAdmin && (
                          <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                            操作
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className='divide-y divide-gray-100 bg-white'>
                      {visibleEvents.map((event) => {
                        const ended = isEventEnded(event);
                        return (
                          <tr
                            key={event.id}
                            className={`group transition-colors duration-150 ${
                              ended ? 'bg-gray-50/70 text-gray-400' : 'hover:bg-gray-50/50'
                            }`}
                          >
                            <td
                              className={`py-3 sm:py-3.5 px-4 sm:px-6 font-semibold ${eventTextCellClass} ${
                                ended ? 'text-gray-400' : 'text-gray-900'
                              }`}
                            >
                              {event.name}
                              {ended && (
                                <span className='ml-2 inline-block rounded-full bg-gray-200 text-gray-500 text-[10px] font-semibold px-2 py-0.5 align-middle'>
                                  終了
                                </span>
                              )}
                            </td>
                            <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap tabular-nums'>
                              {/* 複数日開催は「開始日 〜」「終了日」の2行に分けて列幅を抑える */}
                              {event.startDate === event.endDate ? (
                                event.startDate
                              ) : (
                                <>
                                  {event.startDate} 〜
                                  <br />
                                  {event.endDate}
                                </>
                              )}
                            </td>
                            {/* PC・タブレット幅でも横スクロールせずに押せるよう、開催期間のすぐ後ろに置く */}
                            <td className='py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap'>
                              <RowActionButton
                                variant='edit'
                                onClick={() => openDetail(event)}
                              >
                                詳細を見る
                              </RowActionButton>
                            </td>
                            <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right whitespace-nowrap tabular-nums'>
                              {event.salesAmount !== null ? (
                                // 売上は終了後に記録するため、終了済みの行（薄い文字）でも読めるよう濃くする
                                // 諸経費を差し引いた額を表示し、差し引いた場合は/salesと同じ形で内訳を添える（decisions/54）
                                <>
                                  <p className='font-semibold text-gray-700'>
                                    {formatYen(
                                      calcEventNetSalesAmount(
                                        event.salesAmount,
                                        event.salesExpenses,
                                      ) ?? 0,
                                    )}
                                  </p>
                                  {(event.salesExpenses ?? 0) > 0 && (
                                    <p className='text-xs text-gray-400 font-normal'>
                                      {formatYen(event.salesAmount)} − 諸経費
                                      {formatYen(event.salesExpenses ?? 0)}
                                    </p>
                                  )}
                                </>
                              ) : ended ? (
                                <span className='text-xs'>未記録</span>
                              ) : (
                                '−'
                              )}
                            </td>
                            <td className={`py-3 sm:py-3.5 px-4 sm:px-6 ${eventTextCellClass}`}>
                              {event.where || '−'}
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
                                    onClick={() => openEditForm(event)}
                                  >
                                    編集
                                  </RowActionButton>
                                  <RowActionButton
                                    variant='delete'
                                    onClick={() => handleDelete(event)}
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
          </div>

          {detailEvent && (
            <div ref={detailPanelRef}>
              <EventDetailPanel
                event={detailEvent}
                images={imagesForEvent(detailEvent.id)}
                onClose={() => setDetailEvent(null)}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<p className='p-6 text-sm text-gray-400'>読み込み中…</p>}>
      <EventsPageContent />
    </Suspense>
  );
}
