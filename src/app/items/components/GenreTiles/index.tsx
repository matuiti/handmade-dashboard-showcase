'use client';

import type { Genre } from '@/lib/data/genres-repository';

/** ジャンル以外に並べる特別なタイル（URLの ?genre= に入る値でもある） */
export const UNASSIGNED_GENRE_KEY = 'unassigned';
export const ALL_GENRE_KEY = 'all';

function Tile({
  label,
  count,
  imageUrl,
  variant = 'genre',
  onClick,
}: {
  label: string;
  count: number;
  imageUrl?: string;
  variant?: 'genre' | 'special';
  onClick: () => void;
}) {
  return (
    <button
      type='button'
      onClick={onClick}
      className={`group relative aspect-4/3 overflow-hidden rounded-2xl text-left shadow-sm transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        variant === 'special'
          ? 'border-2 border-dashed border-brand-200 bg-white'
          : 'border-4 border-white bg-linear-to-br from-pastel-pink to-pastel-lavender'
      }`}
    >
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=''
          className='absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-105'
        />
      )}
      {/* 画像全体を暗く重ねるとパステルがくすむため（docs/design-direction.md）、
          文字だけを白いステッカー風の札に載せて読みやすさを確保する */}
      <div
        className={`relative flex size-full flex-col items-center gap-0.5 p-2 text-center ${
          variant === 'special' ? 'justify-center text-gray-600' : 'justify-end'
        }`}
      >
        {variant === 'genre' ? (
          <span className='inline-flex max-w-full flex-wrap items-baseline justify-center gap-x-1.5 rounded-full bg-white/95 px-3 py-1 shadow-sm'>
            <span className='text-sm sm:text-base font-bold leading-snug break-all text-gray-800'>
              {label}
            </span>
            <span className='text-xs tabular-nums text-gray-500'>{count}種</span>
          </span>
        ) : (
          <>
            <span className='text-sm sm:text-base font-bold leading-snug break-all'>
              {label}
            </span>
            <span className='text-xs tabular-nums text-gray-400'>{count}種</span>
          </>
        )}
      </div>
    </button>
  );
}

/**
 * 商品ページのトップに並べるジャンルのタイル。登録したジャンルを並び順どおりに出し、
 * ジャンル未設定の商品があれば「未分類」、最後に全商品を横断して見る「すべての商品」を出す。
 */
export function GenreTiles({
  genres,
  countByGenreId,
  unassignedCount,
  totalCount,
  onSelect,
}: {
  genres: Genre[];
  countByGenreId: Map<string, number>;
  unassignedCount: number;
  totalCount: number;
  onSelect: (key: string) => void;
}) {
  return (
    <div className='grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4'>
      {genres.map((genre) => (
        <Tile
          key={genre.id}
          label={genre.name}
          count={countByGenreId.get(genre.id) ?? 0}
          imageUrl={genre.imageUrl}
          onClick={() => onSelect(genre.id)}
        />
      ))}
      {unassignedCount > 0 && (
        <Tile
          label='未分類'
          count={unassignedCount}
          variant='special'
          onClick={() => onSelect(UNASSIGNED_GENRE_KEY)}
        />
      )}
      <Tile
        label='すべての商品'
        count={totalCount}
        variant='special'
        onClick={() => onSelect(ALL_GENRE_KEY)}
      />
    </div>
  );
}
