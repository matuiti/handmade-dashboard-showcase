'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Item } from '@/lib/data/items-repository';
import { RowActionButton } from '@/components/ui/rowActions';

// 売上入力（/sales）とイベントの売上入力（/events、decisions/53）で共用する。
// 入力欄のスタイルは各ページのinputClassと揃えている。
const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

function ItemSelect({
  items,
  value,
  onChange,
}: {
  items: Item[];
  value: string;
  onChange: (itemId: string) => void;
}) {
  return (
    <div className='relative flex-1 min-w-40'>
      <select
        className={`${inputClass} bg-white appearance-none pr-9`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value=''>商品を選択</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
      <ChevronDown className='pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-gray-400' />
    </div>
  );
}

// 「商品から入力する」電卓。売れた商品×個数を入力し、「反映」で呼び出し側フォームの個数に
// 合計を転記し、メモに「【売れた商品】…（計n個）」の形で書き出す（decisions/54）。
// 金額の計算・転記はしない（売上金額は明細の合計をそのまま入力する）。商品ごとの販売数は
// 構造化データとしては保存せず、メモのテキストとして残すだけ（decisions/11の方針を維持）。
type CalcLine = { itemId: string; quantity: number };

// 前回の自動出力部分（見出しから「（計n個）」まで）。再反映時はここだけを置き換える
const SOLD_ITEMS_BLOCK = /【売れた商品】[\s\S]*?（計\d+個）/;

// メモに売れた商品の書き出しを反映する。既に自動出力部分があればそこだけ置き換え、
// 手で書いた部分は残す。無ければ末尾に（空行を挟んで）追記する
export function mergeSoldItemsIntoMemo(memo: string, soldItemsText: string) {
  if (SOLD_ITEMS_BLOCK.test(memo)) {
    return memo.replace(SOLD_ITEMS_BLOCK, () => soldItemsText);
  }
  const trimmed = memo.trimEnd();
  return trimmed ? `${trimmed}\n\n${soldItemsText}` : soldItemsText;
}

export default function SalesCalculator({
  items,
  onApply,
}: {
  items: Item[];
  onApply: (result: { quantity: number; soldItemsText: string }) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [lines, setLines] = useState<CalcLine[]>([]);

  const addLine = () => setLines((ls) => [...ls, { itemId: '', quantity: 0 }]);
  const updateLine = (index: number, patch: Partial<CalcLine>) =>
    setLines((ls) =>
      ls.map((line, i) => (i === index ? { ...line, ...patch } : line)),
    );
  const removeLine = (index: number) =>
    setLines((ls) => ls.filter((_, i) => i !== index));

  // 商品が未選択・個数が0の行は数えない。同じ商品を複数行に分けて入れた場合は1行にまとめる
  const soldItems: { itemId: string; name: string; quantity: number }[] = [];
  for (const line of lines) {
    const item = items.find((i) => i.id === line.itemId);
    if (!item || line.quantity <= 0) continue;
    const existing = soldItems.find((s) => s.itemId === item.id);
    if (existing) existing.quantity += line.quantity;
    else
      soldItems.push({ itemId: item.id, name: item.name, quantity: line.quantity });
  }
  const quantityTotal = soldItems.reduce((sum, s) => sum + s.quantity, 0);

  const handleApply = () => {
    const soldItemsText = [
      '【売れた商品】',
      ...soldItems.map((s) => `・${s.name} ×${s.quantity}`),
      `（計${quantityTotal}個）`,
    ].join('\n');
    onApply({ quantity: quantityTotal, soldItemsText });
  };

  return (
    <div className='border border-gray-100 rounded-lg bg-gray-50'>
      <button
        type='button'
        onClick={() => setIsOpen((v) => !v)}
        className='w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-gray-600 hover:text-gray-900 transition-colors'
      >
        商品から入力する（任意。売れた商品はメモに残ります）
        <ChevronDown
          className={`size-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className='px-3.5 pb-3.5 space-y-3'>
          {lines.length === 0 ? (
            <p className='text-xs text-gray-400'>
              「＋ 商品を追加」から、売れた商品と個数を入力してください。
            </p>
          ) : (
            <div className='space-y-2'>
              {lines.map((line, index) => (
                <div key={index} className='flex flex-wrap items-center gap-2'>
                  <ItemSelect
                    items={items}
                    value={line.itemId}
                    onChange={(itemId) => updateLine(index, { itemId })}
                  />
                  <input
                    type='number'
                    min={0}
                    step='1'
                    className={`${inputClass} bg-white w-24! shrink-0`}
                    value={line.quantity === 0 ? '' : line.quantity}
                    onChange={(e) =>
                      updateLine(index, {
                        quantity: Number(e.target.value) || 0,
                      })
                    }
                    placeholder='個数'
                  />
                  <button
                    type='button'
                    onClick={() => removeLine(index)}
                    className='shrink-0 text-xs text-red-600 hover:text-red-800 transition-colors px-1'
                  >
                    削除
                  </button>
                </div>
              ))}
            </div>
          )}

          <RowActionButton
            variant='edit'
            onClick={addLine}
          >
            ＋ 商品を追加
          </RowActionButton>

          <div className='flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-200'>
            <p className='text-xs text-gray-500'>
              個数合計 {quantityTotal}個
            </p>
            <button
              type='button'
              onClick={handleApply}
              disabled={soldItems.length === 0}
              className='rounded-lg bg-brand-600 text-white text-xs font-semibold px-3 py-1.5 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
            >
              個数・メモに反映させる
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
