// components/SalesSection.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Sector,
  Rectangle,
  PieProps,
} from 'recharts';
import type { MonthlySalesSummary } from '@/lib/data/sales-summary';
import { EVENTS_SERIES_NAME } from '@/lib/event-sales-series';
import HelpButton from '@/components/ui/helpButton';
import { tableHeadClass } from '@/components/ui/tableScroll';

// --- 型定義 ---
// 月次データは lib/data/sales-summary.ts の型をそのまま使う（型定義の二重管理を避けるため）。
// 作家ヒアリングを受け、原価・粗利・利益・商品特定済みカバー率の表示は廃止し、
// 売上のみのシンプルな表示にしている
// （decisions/11-simplify-cost-tracking-and-sale-input-after-artist-feedback.md 参照）。
type MonthlyData = MonthlySalesSummary;

interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
  payload?: MonthlyData;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

// 月次業績推移グラフ・表の表示期間（何ヶ月分か）
type RangeSize = 3 | 6 | 12 | 24;

// 売上セクション内の表示タブ（全体／ショップ別）
type SalesTab = 'overall' | 'byShop';

// 販売チャネルの色は固定パレットではなく、インデックスから自動生成する。黄金角（137.508°）ずつ
// 色相をずらしていく方式で、チャネルが何色になっても隣接する色同士が被りにくく、
// かつ後から新しいチャネルが増えても既存チャネルの色が変わらない（色相環上の同じ位置に留まる）という利点がある。
// 「ショップ名 → 初めて登場した順のインデックス」は、実データを取得したコンポーネント内（shopNames）で決める。
const GOLDEN_ANGLE = 137.508;
const getShopColor = (index: number) => {
  const hue = Math.round((index * GOLDEN_ANGLE) % 360);
  return `hsl(${hue}, 68%, 62%)`;
};

// 月次売上推移の棒（店舗＋イベントの積み上げ）の色。イベントの色はショップ別の
// グラフ・表の「イベント」系列にも使い、どのグラフでも同じ色で見分けられるようにする（decisions/53）
const SHOP_SALES_COLOR = '#ff8fa3';
const EVENT_SALES_COLOR = '#6cb8e6';

// データは「万円」単位ではなく実際の円額で保持しているため、そのままフォーマットする
const formatCurrency = (val: number) => {
  return new Intl.NumberFormat('ja-JP', {
    style: 'currency',
    currency: 'JPY',
  }).format(val);
};

// グラフの軸ラベル用。ある目盛りは「3.5万」、別の目盛りは「3500」のように単位が
// 目盛りごとに変わってしまうと分かりにくいため、軸は常に同じ形式（3桁区切りの数字のみ）
// で統一する。正確な金額はツールチップ・凡例・表側の formatCurrency（¥表記）で確認できる。
const formatAxisNumber = (val: number) => `${val.toLocaleString('ja-JP')}円`;

// フル表記の月ラベル（例: 2024年1月）。ツールチップ見出しなど、曖昧さを避けたい箇所で使用
const fullLabel = (entry: MonthlyData) => `${entry.year}年${entry.month}月`;

// 店舗・イベントの内訳と合計を出す。イベントの売上を記録していない月は「−」とする
const MonthlyTrendTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  const entry = payload?.[0]?.payload;
  if (!active || !entry) return null;
  const rows = [
    { name: '店舗', color: SHOP_SALES_COLOR, value: entry.店舗売上 },
    { name: 'イベント', color: EVENT_SALES_COLOR, value: entry.イベント売上 },
  ];

  return (
    <div className='bg-white rounded-lg border border-gray-200 shadow-lg px-4 py-3 min-w-40'>
      <p className='text-xs font-bold text-gray-900 mb-2 pb-2 border-b border-gray-100'>
        {label}
      </p>
      <div className='space-y-1.5'>
        {rows.map((row) => (
          <div key={row.name} className='flex items-center justify-between gap-6'>
            <span className='flex items-center gap-1.5 text-xs text-gray-500'>
              <span className='w-2 h-2 rounded-full shrink-0' style={{ backgroundColor: row.color }} />
              {row.name}
            </span>
            <span className='text-xs font-semibold text-gray-900 tabular-nums'>
              {row.value === null ? '−' : formatCurrency(row.value)}
            </span>
          </div>
        ))}
      </div>
      <div className='flex items-center justify-between gap-6 mt-2 pt-2 border-t border-gray-100'>
        <span className='text-xs font-bold text-gray-700'>合計</span>
        <span className='text-xs font-bold text-gray-900 tabular-nums'>
          {formatCurrency(entry.売上)}
        </span>
      </div>
    </div>
  );
};

// ショップ別推移パネル用ツールチップ
const ShopTrendTooltip = ({ active, payload, label }: CustomTooltipProps) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className='bg-white rounded-lg border border-gray-200 shadow-lg px-4 py-3 min-w-40'>
      <p className='text-xs font-bold text-gray-900 mb-2 pb-2 border-b border-gray-100'>
        {label}
      </p>
      <div className='space-y-1.5'>
        {payload.map((item) => (
          <div
            key={item.name}
            className='flex items-center justify-between gap-6'
          >
            <span className='flex items-center gap-1.5 text-xs text-gray-500'>
              <span
                className='w-2 h-2 rounded-full shrink-0'
                style={{ backgroundColor: item.color }}
              />
              {item.name}
            </span>
            <span className='text-xs font-semibold text-gray-900 tabular-nums'>
              {formatCurrency(item.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// 円グラフ用ツールチップ。他のグラフ（月次業績推移・ショップ別推移）のツールチップと
// 見た目・金額表記（formatCurrencyによる¥表記）を揃え、グラフ間で表記がバラつかないようにする
const PieTooltip = ({ active, payload }: CustomTooltipProps) => {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];

  return (
    <div className='bg-white rounded-lg border border-gray-200 shadow-lg px-4 py-3 min-w-35'>
      <p className='flex items-center gap-1.5 text-xs font-bold text-gray-900 mb-1'>
        <span
          className='w-2 h-2 rounded-full shrink-0'
          style={{ backgroundColor: item.color }}
        />
        {item.name}
      </p>
      <p className='text-xs font-semibold text-gray-700 tabular-nums'>
        {formatCurrency(item.value)}
      </p>
    </div>
  );
};

// 期間選択の丸ボタン（3/6/12/24ヶ月）
const RangeToggle = ({
  value,
  active,
  onClick,
}: {
  value: RangeSize;
  active: boolean;
  onClick: () => void;
}) => (
  <button
    type='button'
    onClick={onClick}
    className={`px-3 py-1 text-xs font-semibold rounded-full transition-colors ${
      active
        ? 'bg-brand-600 text-white'
        : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
    }`}
  >
    {value >= 24 ? `${value / 12}年` : `${value}ヶ月`}
  </button>
);

// ナビゲーションボタン用の矢印アイコン。文字（‹›«»）はフォントによって視覚的な重心が
// 上下中央からズレることがあるため、SVGで描画して確実に中央揃えにする
const ChevronIcon = ({ direction }: { direction: 'left' | 'right' }) => (
  <svg
    width='14'
    height='14'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2.5'
    strokeLinecap='round'
    strokeLinejoin='round'
    className='block'
  >
    <polyline
      points={direction === 'left' ? '15 6 9 12 15 18' : '9 6 15 12 9 18'}
    />
  </svg>
);

const ChevronsIcon = ({ direction }: { direction: 'left' | 'right' }) => (
  <svg
    width='14'
    height='14'
    viewBox='0 0 24 24'
    fill='none'
    stroke='currentColor'
    strokeWidth='2.5'
    strokeLinecap='round'
    strokeLinejoin='round'
    className='block'
  >
    {direction === 'left' ? (
      <>
        <polyline points='11 17 6 12 11 7' />
        <polyline points='18 17 13 12 18 7' />
      </>
    ) : (
      <>
        <polyline points='13 17 18 12 13 7' />
        <polyline points='6 17 11 12 6 7' />
      </>
    )}
  </svg>
);

// 前へ／次へ移動ボタン（1ヶ月単位・1年単位を共通化）
const NavButton = ({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void;
  disabled: boolean;
  label: string;
  children: React.ReactNode;
}) => (
  <button
    type='button'
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className='min-w-7 h-7 px-1.5 flex items-center justify-center rounded-full border border-gray-200 text-gray-500 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors'
  >
    {children}
  </button>
);

// セクション内の「全体」「ショップ別」切り替えタブ
const SalesTabs = ({
  tab,
  onChange,
}: {
  tab: SalesTab;
  onChange: (tab: SalesTab) => void;
}) => (
  <div className='flex items-center gap-1 bg-gray-100 rounded-full p-1' role='tablist'>
    {(
      [
        { key: 'overall', label: '全体', accent: 'bg-brand-600' },
        { key: 'byShop', label: 'ショップ別', accent: 'bg-violet-600' },
      ] as const
    ).map((opt) => (
      <button
        key={opt.key}
        type='button'
        role='tab'
        aria-selected={tab === opt.key}
        onClick={() => onChange(opt.key)}
        className={`px-4 py-1.5 text-sm font-semibold rounded-full transition-colors ${
          tab === opt.key
            ? `${opt.accent} text-white shadow-sm`
            : 'text-gray-500 hover:text-gray-700'
        }`}
      >
        {opt.label}
      </button>
    ))}
  </div>
);

// セクション内の「全体」「ショップ別」グループ見出し
// 説明は見出し下に出さず「?」に収める（decisions/49）
const GroupHeading = ({
  label,
  accent,
  helpText,
}: {
  label: string;
  accent: 'blue' | 'violet';
  helpText: string;
}) => (
  <div className='flex items-center gap-3'>
    <span
      className={`w-1.5 h-6 rounded-full shrink-0 ${accent === 'blue' ? 'bg-brand-500' : 'bg-violet-500'}`}
    />
    <h3 className='text-base font-bold text-gray-900 leading-tight flex items-center gap-1.5'>
      {label}
      <HelpButton text={helpText} />
    </h3>
  </div>
);

export default function SalesSection() {
  // --- 実データの取得（Sales × Shops の月次集計。lib/data/sales-summary.ts参照） ---
  const [months, setMonths] = useState<MonthlyData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // --- 「全体」「ショップ別」表示タブ ---
  const [salesTab, setSalesTab] = useState<SalesTab>('overall');

  // --- 月次業績推移グラフ・表・ショップ別推移パネル：共通の表示期間 ---
  const [rangeSize, setRangeSize] = useState<RangeSize>(3);
  const [rangeEndIndex, setRangeEndIndex] = useState<number>(0);

  // --- ショップ別売上比率（単月内訳）：表示する対象月 ---
  const [pieMonthIndex, setPieMonthIndex] = useState<number>(0);

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する（shops/page.tsx等と同じ方針）。
  useEffect(() => {
    let cancelled = false;
    fetch('/api/sales/summary')
      .then((r) => r.json())
      .then((res) => {
        if (cancelled) return;
        if (!res.ok)
          throw new Error(res.message ?? '売上データの取得に失敗しました。');
        const fetchedMonths: MonthlyData[] = res.months;
        setMonths(fetchedMonths);
        const last = Math.max(fetchedMonths.length - 1, 0);
        setRangeEndIndex(last);
        setPieMonthIndex(last);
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
  }, []);

  const lastIndex = months.length - 1;

  const windowedData = useMemo(
    () =>
      months.slice(Math.max(0, rangeEndIndex - rangeSize + 1), rangeEndIndex + 1),
    [months, rangeEndIndex, rangeSize],
  );

  const canGoPrevMonth = rangeEndIndex - 1 - rangeSize + 1 >= 0;
  const canGoNextMonth = rangeEndIndex + 1 <= lastIndex;
  const canGoPrevYear = rangeEndIndex - 12 - rangeSize + 1 >= 0;
  const canGoNextYear = rangeEndIndex + 12 <= lastIndex;

  const handleRangeSizeChange = (size: RangeSize) => {
    setRangeSize(size);
    setRangeEndIndex((prev) => Math.max(prev, size - 1));
  };

  const pieEntry = months[pieMonthIndex];

  // --- ショップ別推移パネル ---
  const shopTrendData = useMemo(
    () =>
      windowedData.map((entry) => {
        const point: Record<string, string | number> = {
          id: entry.id,
          label: entry.label,
        };
        entry.shops.forEach((s) => {
          point[s.name] = s.売上;
        });
        return point;
      }),
    [windowedData],
  );

  // 販売チャネルの一覧。特定の月（例えば最初の月）だけを見るのではなく、
  // 取得した全期間に一度でも登場したチャネルを「初めて登場した順」に集める。
  // こうしておくと、新しいチャネルが途中の月から始まっても一覧に反映され、
  // かつ既存チャネルの並び順（＝色）が後から追加されたチャネルによってズレることもない。
  // 「イベント」系列（全イベントの合計。decisions/53）は店舗とは性質が違うので常に末尾に置き、
  // 色も固定（EVENT_SALES_COLOR）にする。店舗の色の割り当てにも影響させない
  const shopNames = useMemo(() => {
    const names = Array.from(
      new Set(months.flatMap((m) => m.shops.map((s) => s.name))),
    );
    const shopOnly = names.filter((name) => name !== EVENTS_SERIES_NAME);
    return names.length === shopOnly.length
      ? shopOnly
      : [...shopOnly, EVENTS_SERIES_NAME];
  }, [months]);

  const colorOf = useCallback(
    (name: string) =>
      name === EVENTS_SERIES_NAME
        ? EVENT_SALES_COLOR
        : getShopColor(shopNames.indexOf(name)),
    [shopNames],
  );

  // 月次売上推移の棒は店舗→イベントの順に積む。角丸は一番上の段にだけ付けたいので、
  // イベントの売上がない月は店舗の棒の上側を丸める
  const renderShopSalesBar = useCallback((props: unknown) => {
    const { payload, ...rest } = props as { payload?: MonthlyData } & Record<
      string,
      unknown
    >;
    const isTop = !payload?.イベント売上;
    return <Rectangle {...rest} radius={isTop ? [8, 8, 0, 0] : 0} />;
  }, []);

  const hasEventSalesInWindow = windowedData.some(
    (entry) => entry.イベント売上 !== null,
  );

  // 表示中の期間に実際に登場するチャネルだけを凡例・グラフの系列に出す。
  // shopNames（全期間の集合）をそのまま使うと、まだ選択中の期間に一度も
  // 登場していないチャネルの凡例だけが表示されて線が無い、という空振り状態になるため。
  // 色は shopNames 側のインデックスを引いているので、期間を変えても同じチャネルは同じ色のまま。
  const visibleShopNames = useMemo(
    () =>
      shopNames.filter((name) =>
        windowedData.some((entry) => entry.shops.some((s) => s.name === name)),
      ),
    [windowedData, shopNames],
  );

  // Cell は非推奨のため、Pie の shape prop でショップ名ごとに色分けする。
  // month によっては一部チャネルのデータが無く、その月の data 配列内での
  // 並び順（ローカルのindex）がチャネルごとに変わってしまうため、
  // 色は必ず「ショップ名 → shopNames内の位置」から決める
  const renderPieShape = useCallback(
    (props: unknown) => {
      const { index, payload, ...rest } = props as {
        index: number;
        payload?: { name?: string };
      } & Record<string, unknown>;
      const name = payload?.name;
      return (
        <Sector
          {...rest}
          fill={
            name && shopNames.includes(name) ? colorOf(name) : getShopColor(index)
          }
        />
      );
    },
    [shopNames, colorOf],
  );

  const periodLabel = `${windowedData[0]?.label} 〜 ${windowedData[windowedData.length - 1]?.label}`;

  return (
    <section className='space-y-5 sm:space-y-6 rounded-3xl border-2 border-white bg-pastel-mint/60 shadow-sm p-4 sm:p-6'>
      <div className='border-b border-gray-200 pb-3 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            売上
            <HelpButton text='月次推移およびショップ別の売上' />
          </h2>
        </div>
        {!isLoading && !loadError && months.length > 0 && (
          <SalesTabs tab={salesTab} onChange={setSalesTab} />
        )}
      </div>

      {isLoading ? (
        <p className='text-sm text-gray-400 py-6'>読み込み中…</p>
      ) : loadError ? (
        <p className='text-sm text-red-600 py-6'>{loadError}</p>
      ) : months.length === 0 ? (
        <p className='text-sm text-gray-400 py-6'>
          まだ売上データがありません。「売上」ページから売上を入力するか、「イベント管理」でイベントの売上を記録すると、ここに集計結果が表示されます。
        </p>
      ) : (
        <>
      {/* 期間コントロール（全体・ショップ別どちらのグループにも共通で影響） */}
      <div className='flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 bg-gray-50 rounded-xl px-3 sm:px-4 py-3 border border-gray-100'>
        <div className='flex items-center gap-2 flex-wrap'>
          <span className='text-xs font-semibold text-gray-500 whitespace-nowrap flex items-center gap-1'>
            表示期間
            <HelpButton text='グラフや表に表示する期間の長さです。3〜24ヶ月から選べます。◀▶ボタンで期間そのものを前後にずらせます（1ヶ月ずつ／1年ずつ）。' />
          </span>
          <div className='flex items-center gap-1 flex-wrap'>
            <RangeToggle
              value={3}
              active={rangeSize === 3}
              onClick={() => handleRangeSizeChange(3)}
            />
            <RangeToggle
              value={6}
              active={rangeSize === 6}
              onClick={() => handleRangeSizeChange(6)}
            />
            <RangeToggle
              value={12}
              active={rangeSize === 12}
              onClick={() => handleRangeSizeChange(12)}
            />
            <RangeToggle
              value={24}
              active={rangeSize === 24}
              onClick={() => handleRangeSizeChange(24)}
            />
          </div>
        </div>
        <div className='flex items-center justify-center sm:justify-end gap-1.5 sm:gap-2'>
          <NavButton
            label='1年前へ'
            disabled={!canGoPrevYear}
            onClick={() => setRangeEndIndex((p) => p - 12)}
          >
            <ChevronsIcon direction='left' />
          </NavButton>
          <NavButton
            label='1ヶ月前へ'
            disabled={!canGoPrevMonth}
            onClick={() => setRangeEndIndex((p) => p - 1)}
          >
            <ChevronIcon direction='left' />
          </NavButton>
          <span className='text-xs font-semibold text-gray-700 tabular-nums whitespace-nowrap min-w-27.5 sm:min-w-32.5 text-center'>
            {periodLabel}
          </span>
          <NavButton
            label='1ヶ月先へ'
            disabled={!canGoNextMonth}
            onClick={() => setRangeEndIndex((p) => p + 1)}
          >
            <ChevronIcon direction='right' />
          </NavButton>
          <NavButton
            label='1年先へ'
            disabled={!canGoNextYear}
            onClick={() => setRangeEndIndex((p) => p + 12)}
          >
            <ChevronsIcon direction='right' />
          </NavButton>
        </div>
      </div>

      {/* ================= 全体グループ：売上全体の推移 ================= */}
      {/* 「ショップ別」エリアと混同しないよう、グループ全体をうっすら色付きのトレイで囲み、
          カード（白背景）がそのトレイの上に乗っている見た目にして領域の境目を分かりやすくする。
          タブ切り替えなので、非表示中もアンマウントせず hidden で保持し、
          チャートのアニメーション再生やスクロール位置のリセットが起きないようにする */}
      <div
        hidden={salesTab !== 'overall'}
        className='rounded-2xl bg-brand-50/60 border border-brand-100 p-3 sm:p-4 space-y-4'
      >
        <GroupHeading
          label='全体'
          accent='blue'
          helpText='minneやBASEなどのネットショップ、委託販売している実店舗など、すべてのお店の売上に、イベントで記録した売上を合わせた推移です。'
        />

        <div className='bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col h-75 sm:h-90 lg:h-100'>
          <div className='mb-3 sm:mb-4'>
            <h3 className='flex items-center gap-1.5 text-sm font-bold text-gray-800'>
              月次売上推移
              <HelpButton text='棒の高さ＝その月の売上合計（お店＋イベント）です。棒の中は、お店の売上とイベントの売上で色分けしています。イベントの売上は開催開始日の月に入ります。棒をクリックすると内訳が見られます。' />
            </h3>
            {/* イベントの売上が表示期間に無いときは1色だけなので凡例は出さない */}
            {hasEventSalesInWindow && (
              <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2'>
                {[
                  { name: '店舗', color: SHOP_SALES_COLOR },
                  { name: 'イベント', color: EVENT_SALES_COLOR },
                ].map((item) => (
                  <span
                    key={item.name}
                    className='flex items-center gap-1.5 text-xs text-gray-600'
                  >
                    <span
                      className='w-2.5 h-2.5 rounded-full shrink-0'
                      style={{ backgroundColor: item.color }}
                    />
                    {item.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          {/* 月数が少ない（3ヶ月など）時にPCの広い画面で棒の間が間延びしないよう、
              グラフの横幅に月数に応じた上限を設けて中央に寄せ、棒も少し太くする */}
          <div
            className='flex-1 w-full min-h-0 mx-auto'
            style={{ maxWidth: 80 + windowedData.length * 180 }}
          >
            <ResponsiveContainer width='100%' height='100%'>
              <BarChart
                data={windowedData}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                barCategoryGap='28%'
              >
                <CartesianGrid
                  strokeDasharray='3 3'
                  stroke='#ebe4e0'
                  vertical={false}
                />
                <XAxis
                  dataKey='label'
                  tick={{ fill: '#6b615e', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  interval='preserveStartEnd'
                />
                <YAxis
                  tick={{ fill: '#a99e99', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => formatAxisNumber(v)}
                  width={80}
                />
                <Tooltip
                  content={<MonthlyTrendTooltip />}
                  cursor={{ fill: '#fff3f6' }}
                  trigger='click'
                />
                <Bar
                  dataKey='店舗売上'
                  name='店舗'
                  stackId='total'
                  fill={SHOP_SALES_COLOR}
                  maxBarSize={windowedData.length <= 3 ? 64 : windowedData.length <= 6 ? 52 : 40}
                  shape={renderShopSalesBar}
                />
                <Bar
                  dataKey='イベント売上'
                  name='イベント'
                  stackId='total'
                  fill={EVENT_SALES_COLOR}
                  maxBarSize={windowedData.length <= 3 ? 64 : windowedData.length <= 6 ? 52 : 40}
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 売上データ詳細：行数が多くても縦に伸び切らないよう内部スクロール */}
        <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
          <div className='p-3.5 sm:p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2'>
            <h3 className='text-sm font-bold text-gray-800'>売上の一覧</h3>
            <span className='text-xs text-gray-400 whitespace-nowrap shrink-0'>
              {periodLabel}・{windowedData.length}ヶ月分
            </span>
          </div>
          <div className='overflow-auto max-h-105'>
            <table className='w-full text-left text-sm text-gray-500 border-collapse'>
              <thead className={tableHeadClass}>
                <tr>
                  <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                    月
                  </th>
                  {/* 優先して見たいのは月の総売上（decisions/53）。スマホで右側の列が
                      隠れても合計は見えるよう、合計を月のすぐ右に置き、内訳はその後ろに並べる */}
                  <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 text-right font-bold text-brand-600 whitespace-nowrap'>
                    合計
                  </th>
                  <th className='sticky top-0 z-10 bg-gray-50 py-3 px-3 sm:px-5 text-right font-bold text-gray-500 whitespace-nowrap'>
                    店舗
                  </th>
                  <th className='sticky top-0 z-10 bg-gray-50 py-3 px-3 sm:px-5 text-right font-bold text-gray-500 whitespace-nowrap'>
                    イベント
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-gray-100 bg-white'>
                {windowedData.map((row) => (
                  <tr
                    key={row.id}
                    className='hover:bg-gray-50/50 transition-colors duration-150'
                  >
                    <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold text-gray-900 whitespace-nowrap'>
                      {fullLabel(row)}
                    </td>
                    <td className='py-3 sm:py-3.5 px-4 sm:px-6 text-right font-semibold text-gray-900 whitespace-nowrap'>
                      {formatCurrency(row.売上)}
                    </td>
                    <td className='py-3 sm:py-3.5 px-3 sm:px-5 text-right font-medium text-gray-700 whitespace-nowrap'>
                      {formatCurrency(row.店舗売上)}
                    </td>
                    {/* イベントの売上を記録していない月は 0円 ではなく「−」 */}
                    <td
                      className={`py-3 sm:py-3.5 px-3 sm:px-5 text-right font-medium whitespace-nowrap ${
                        row.イベント売上 === null ? 'text-gray-300' : 'text-gray-700'
                      }`}
                    >
                      {row.イベント売上 === null ? '−' : formatCurrency(row.イベント売上)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ================= ショップ別グループ：販売チャネルごとの比較 ================= */}
      <div
        hidden={salesTab !== 'byShop'}
        className='rounded-2xl bg-violet-50/60 border border-violet-100 p-3 sm:p-4 space-y-4'
      >
        <GroupHeading
          label='ショップ別'
          accent='violet'
          helpText='minne・Creema・BASE・委託先の実店舗など、お店ごとの売上の内訳を比較できるエリアです。イベントの売上は、個々のイベントではなく全イベントをまとめた「イベント」として並びます（イベントごとの売上はイベント管理で見られます）。'
        />

        {/* 単月のショップ別比率と推移比較は隣り合わせに。円グラフは文字ラベルではなく
            右側の凡例リストで内訳を見せる設計なので、幅が1/3程度でもチャネル数が
            増えたときはリスト側がスクロールするだけで崩れない */}
        <div className='grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6'>
          {/* 左側：単月のショップ別比率 */}
          <div className='lg:col-span-1 bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col h-105 sm:h-110 lg:h-100'>
            <h3 className='mb-2 flex items-center gap-1.5 text-sm font-bold text-gray-800'>
              ショップ別売上比率
              <HelpButton text='ある1ヶ月だけを切り取った、お店ごとの売上の内訳です。◀▶で月を切り替えられます。円グラフをクリックすると金額が見られ、下のリストは金額が多い順に並んでいます。' />
            </h3>

            <div className='flex items-center justify-center gap-3 mb-2'>
              <NavButton
                label='前の月へ'
                disabled={pieMonthIndex === 0}
                onClick={() => setPieMonthIndex((p) => p - 1)}
              >
                <ChevronIcon direction='left' />
              </NavButton>
              <span className='text-xs font-semibold text-gray-600 tabular-nums'>
                {fullLabel(pieEntry)}実績
              </span>
              <NavButton
                label='次の月へ'
                disabled={pieMonthIndex === lastIndex}
                onClick={() => setPieMonthIndex((p) => p + 1)}
              >
                <ChevronIcon direction='right' />
              </NavButton>
            </div>

            {/* 円グラフ本体には引き出し線・テキストラベルを付けず、下側の凡例リストで
                内訳を確認する形にしている。販売チャネルがいくら増えても、
                凡例側がスクロールするだけで円グラフ自体が崩れることはない */}
            <div className='h-37.5 shrink-0'>
              <ResponsiveContainer width='100%' height='100%'>
                <PieChart>
                  <Tooltip content={<PieTooltip />} trigger='click' />
                  <Pie
                    data={pieEntry.shops}
                    cx='50%'
                    cy='50%'
                    outerRadius={62}
                    innerRadius={38}
                    dataKey='売上'
                    isAnimationActive={false}
                    shape={renderPieShape as PieProps['shape']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className='flex-1 min-h-0 overflow-y-auto pr-1 space-y-1 mt-2'>
              {(() => {
                const total = pieEntry.shops.reduce((sum, s) => sum + s.売上, 0);
                return [...pieEntry.shops]
                  .sort((a, b) => b.売上 - a.売上)
                  .map((shop) => {
                    const val = shop.売上;
                    const pct = total > 0 ? (val / total) * 100 : 0;
                    return (
                      <div
                        key={shop.name}
                        className='flex items-center justify-between gap-3 py-1.5 border-b border-gray-50 last:border-0'
                      >
                        <span className='flex items-center gap-2 min-w-0'>
                          <span
                            className='w-2.5 h-2.5 rounded-full shrink-0'
                            style={{
                              backgroundColor: colorOf(shop.name),
                            }}
                          />
                          <span className='text-xs text-gray-600 truncate'>
                            {shop.name}
                          </span>
                        </span>
                        <span className='flex items-baseline gap-2 shrink-0'>
                          <span className='text-xs font-semibold text-gray-900 tabular-nums'>
                            {formatCurrency(val)}
                          </span>
                          <span className='text-xs text-gray-400 tabular-nums w-12 text-right'>
                            {pct.toFixed(1)}%
                          </span>
                        </span>
                      </div>
                    );
                  });
              })()}
            </div>
          </div>

          {/* 右側：ショップ別推移比較 */}
          <div className='lg:col-span-2 bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col h-75 sm:h-90 lg:h-100'>
            <h3 className='flex items-center gap-1.5 text-sm font-bold text-gray-800 mb-3'>
              ショップ別売上推移比較
              <HelpButton text='各お店の売上金額の推移を表示します。どのお店が伸びているかを比べられます。グラフをクリックするとその月の内訳が見られます。' />
            </h3>

            {/* 凡例はrecharts標準の<Legend>ではなく、通常のDOM要素として自前で描画する。
                店舗数が増えて折り返しても、下のグラフ領域を独立して確保しているので重ならず、
                左揃えで折り返されるので中央にポツンと項目が残ることもない */}
            <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-2'>
              {visibleShopNames.map((name) => (
                <span
                  key={name}
                  className='flex items-center gap-1.5 text-xs text-gray-600'
                >
                  <span
                    className='w-2.5 h-2.5 rounded-full shrink-0'
                    style={{
                      backgroundColor: colorOf(name),
                    }}
                  />
                  {name}
                </span>
              ))}
            </div>

            <div className='flex-1 w-full min-h-0'>
              <ResponsiveContainer width='100%' height='100%'>
                <LineChart
                  data={shopTrendData}
                  margin={{ top: 10, right: 10, left: 8, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray='3 3'
                    stroke='#ebe4e0'
                    vertical={false}
                  />
                  <XAxis
                    dataKey='label'
                    tick={{ fill: '#6b615e', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    interval='preserveStartEnd'
                    padding={{ left: 16, right: 16 }}
                  />
                  <YAxis
                    tick={{ fill: '#a99e99', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => formatAxisNumber(v)}
                    width={80}
                  />
                  <Tooltip
                    content={<ShopTrendTooltip />}
                    trigger='click'
                  />
                  {visibleShopNames.map((name) => (
                    <Line
                      key={name}
                      type='monotone'
                      dataKey={name}
                      stroke={colorOf(name)}
                      strokeWidth={2}
                      dot={shopTrendData.length <= 12}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* 売上データ詳細（ショップ別）：行数が多くても縦に伸び切らないよう内部スクロール */}
        <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
          <div className='p-3.5 sm:p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-2'>
            <h3 className='text-sm font-bold text-gray-800'>
              ショップ別の売上一覧
            </h3>
            <span className='text-xs text-gray-400 whitespace-nowrap shrink-0'>
              {periodLabel}・{windowedData.length}ヶ月分
            </span>
          </div>
          <div className='overflow-auto max-h-105'>
            <table className='w-full text-left text-sm text-gray-500 border-collapse'>
              <thead className={tableHeadClass}>
                <tr>
                  <th className='sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900'>
                    月
                  </th>
                  {shopNames.map((name) => (
                    <th
                      key={name}
                      className='sticky top-0 z-10 bg-gray-50 py-3 px-3 sm:px-5 text-right font-bold text-gray-500 whitespace-nowrap'
                    >
                      <span className='inline-flex items-center gap-1.5'>
                        <span
                          className='w-2 h-2 rounded-full shrink-0'
                          style={{ backgroundColor: colorOf(name) }}
                        />
                        {name}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className='divide-y divide-gray-100 bg-white'>
                {windowedData.map((row) => (
                  <tr
                    key={row.id}
                    className='hover:bg-gray-50/50 transition-colors duration-150'
                  >
                    <td className='py-3 sm:py-3.5 px-4 sm:px-6 font-semibold text-gray-900 whitespace-nowrap'>
                      {fullLabel(row)}
                    </td>
                    {shopNames.map((name) => {
                      const shopEntry = row.shops.find((s) => s.name === name);
                      return (
                        <td
                          key={name}
                          className={`py-3 sm:py-3.5 px-3 sm:px-5 text-right font-medium whitespace-nowrap ${
                            shopEntry ? 'text-brand-600' : 'text-gray-300'
                          }`}
                        >
                          {/* まだ取引が始まっていない月は 0円 ではなく「−」で表示し、
                              「売上ゼロだった」のか「そもそも未取引だった」のかを区別する */}
                          {shopEntry ? formatCurrency(shopEntry.売上) : '−'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
        </>
      )}
    </section>
  );
}
