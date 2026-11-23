'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Item } from '@/lib/data/items-repository';
import type { Genre } from '@/lib/data/genres-repository';
import { useRole } from '@/lib/auth/role-context';
import { ItemForm } from './components/ItemForm';
import { GenreManager } from './components/GenreManager';
import {
  GenreTiles,
  ALL_GENRE_KEY,
  UNASSIGNED_GENRE_KEY,
} from './components/GenreTiles';
import { ErrorMessage } from './components/FormParts';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';
import ExpandableText from '@/components/ui/expandableText';
import TableScroll, {
  actionColumnShadowClass,
  longTextCellClass,
  tableHeadClass,
} from '@/components/ui/tableScroll';

const formatYen = (v: number) => `¥${v.toLocaleString('ja-JP')}`;

async function fetchItemsAndGenres(): Promise<{
  items: Item[];
  genres: Genre[];
}> {
  const [itemsData, genresData] = await Promise.all([
    fetch('/api/items').then((res) => res.json()),
    fetch('/api/genres').then((res) => res.json()),
  ]);
  if (!itemsData.ok)
    throw new Error(itemsData.message ?? '商品一覧の取得に失敗しました。');
  if (!genresData.ok)
    throw new Error(genresData.message ?? 'ジャンル一覧の取得に失敗しました。');
  return { items: itemsData.items, genres: genresData.genres };
}

// ジャンルを開いた時の商品一覧（表）。「すべての商品」の時だけジャンル列を出す。
function ItemTable({
  items,
  genreNameById,
  showGenreColumn,
  isAdmin,
  onEdit,
  onDelete,
}: {
  items: Item[];
  genreNameById: Map<string, string>;
  showGenreColumn: boolean;
  isAdmin: boolean;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
}) {
  const thClass =
    'sticky top-0 z-10 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900';
  const tdClass = 'py-3 sm:py-3.5 px-4 sm:px-6';
  return (
    <TableScroll className='max-h-150'>
      <table className='w-full text-left text-sm text-gray-500 border-collapse'>
        <thead className={tableHeadClass}>
          <tr>
            <th className={thClass} />
            <th className={thClass}>商品名</th>
            {showGenreColumn && <th className={thClass}>ジャンル</th>}
            <th className={`${thClass} text-right`}>販売価格（円）</th>
            <th className={thClass}>メモ</th>
            {/* 表が横スクロールしても編集・削除が常に見えるよう、操作列は右端に固定する（売上・イベントと同じ） */}
            {isAdmin && (
              <th className={`sticky top-0 right-0 z-20 bg-gray-50 py-3 px-4 sm:px-6 font-bold text-gray-900 ${actionColumnShadowClass}`}>
                操作
              </th>
            )}
          </tr>
        </thead>
        <tbody className='divide-y divide-gray-100 bg-white'>
          {items.map((item) => (
            <tr
              key={item.id}
              className='group hover:bg-gray-50/50 transition-colors duration-150'
            >
              <td className={tdClass}>
                {item.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.thumbnailUrl}
                    alt=''
                    className='size-10 max-w-none rounded-lg object-cover border border-gray-200'
                  />
                ) : (
                  <div className='size-10 shrink-0 rounded-lg bg-gray-50 border border-dashed border-gray-200' />
                )}
              </td>
              <td
                className={`${tdClass} font-semibold text-gray-900 whitespace-nowrap`}
              >
                {item.name}
              </td>
              {showGenreColumn && (
                <td className={`${tdClass} whitespace-nowrap`}>
                  {genreNameById.get(item.genreId) ?? '未分類'}
                </td>
              )}
              <td
                className={`${tdClass} text-right tabular-nums whitespace-nowrap`}
              >
                {formatYen(item.price)}
              </td>
              <td className={`${tdClass} ${longTextCellClass}`}>
                <ExpandableText text={item.memo} />
              </td>
              {isAdmin && (
                <td className={`sticky right-0 py-3 sm:py-3.5 px-4 sm:px-6 whitespace-nowrap ${actionColumnShadowClass} transition-colors duration-150 bg-white group-hover:bg-gray-50`}>
                  <RowActions>
                    <RowActionButton
                      variant='edit'
                      onClick={() => onEdit(item)}
                    >
                      編集
                    </RowActionButton>
                    <RowActionButton
                      variant='delete'
                      onClick={() => onDelete(item)}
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
  );
}

/**
 * 商品ページ（decisions/43）。
 * トップはジャンルのタイル。タイルを押すと ?genre=<id> に移動し、そのジャンルの商品を表で出す
 * （URLに持たせることで、スマホの「戻る」でタイルに戻れる）。
 * 商品の登録・編集フォームやジャンル管理を開いている間は、タイル・一覧を隠してそれだけを出す。
 */
function ItemsPageContent() {
  const { isAdmin } = useRole();
  const router = useRouter();
  const searchParams = useSearchParams();
  const genreKey = searchParams.get('genre');

  const [items, setItems] = useState<Item[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [itemFormTarget, setItemFormTarget] = useState<Item | 'new' | null>(
    null,
  );
  const [isManagingGenres, setIsManagingGenres] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoadError(null);
    try {
      const data = await fetchItemsAndGenres();
      setItems(data.items);
      setGenres(data.genres);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'データの取得に失敗しました。',
      );
    }
  };

  // 初回読み込みは、effect本体で直接setStateを呼ばないよう
  // Promiseチェーンのコールバック内でのみ状態更新する（shops/page.tsx と同じ方針）。
  useEffect(() => {
    let cancelled = false;
    fetchItemsAndGenres()
      .then((data) => {
        if (cancelled) return;
        setItems(data.items);
        setGenres(data.genres);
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

  const genreNameById = useMemo(
    () => new Map(genres.map((genre) => [genre.id, genre.name])),
    [genres],
  );
  // 削除済みジャンルを指している商品も「未分類」として数える
  const isUnassigned = (item: Item) => !genreNameById.has(item.genreId);
  const countByGenreId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      counts.set(item.genreId, (counts.get(item.genreId) ?? 0) + 1);
    }
    return counts;
  }, [items]);
  const unassignedCount = items.filter(isUnassigned).length;

  const selectedGenre = genres.find((genre) => genre.id === genreKey) ?? null;
  const visibleItems =
    genreKey === ALL_GENRE_KEY
      ? items
      : genreKey === UNASSIGNED_GENRE_KEY
        ? items.filter(isUnassigned)
        : items.filter((item) => item.genreId === genreKey);
  const selectedTitle =
    genreKey === ALL_GENRE_KEY
      ? 'すべての商品'
      : genreKey === UNASSIGNED_GENRE_KEY
        ? '未分類'
        : selectedGenre?.name;

  const openItemForm = (target: Item | 'new') => {
    setActionError(null);
    setItemFormTarget(target);
    window.scrollTo({ top: 0 });
  };

  const handleItemSaved = async () => {
    setItemFormTarget(null);
    await loadAll();
  };

  const handleDelete = async (item: Item) => {
    if (!window.confirm(`「${item.name}」を削除しますか？`)) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/items/${item.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await loadAll();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    }
  };

  const showBrowseActions = isAdmin && !itemFormTarget && !isManagingGenres;

  const renderBody = () => {
    if (isAdmin && itemFormTarget) {
      return (
        <div className='space-y-2'>
          <p className='text-sm font-semibold text-gray-900'>
            {itemFormTarget === 'new'
              ? '商品を登録'
              : `「${itemFormTarget.name}」を編集`}
          </p>
          <ItemForm
            key={itemFormTarget === 'new' ? 'new' : itemFormTarget.id}
            editingItem={itemFormTarget === 'new' ? null : itemFormTarget}
            genres={genres}
            defaultGenreId={selectedGenre?.id ?? ''}
            onSaved={handleItemSaved}
            onCancel={() => setItemFormTarget(null)}
          />
        </div>
      );
    }

    if (isAdmin && isManagingGenres) {
      return (
        <GenreManager
          genres={genres}
          countByGenreId={countByGenreId}
          onChanged={loadAll}
          onBack={() => setIsManagingGenres(false)}
        />
      );
    }

    if (isLoading) return <p className='p-6 text-sm text-gray-400'>読み込み中…</p>;
    if (loadError) return <p className='p-6 text-sm text-red-600'>{loadError}</p>;

    if (!genreKey) {
      return (
        <div className='space-y-3'>
          {isAdmin && genres.length === 0 && (
            <p className='text-xs text-gray-500'>
              「ジャンルを管理」からジャンルを登録すると、ここにジャンルごとのタイルが並びます。
            </p>
          )}
          <GenreTiles
            genres={genres}
            countByGenreId={countByGenreId}
            unassignedCount={unassignedCount}
            totalCount={items.length}
            onSelect={(key) =>
              router.push(`/items?genre=${encodeURIComponent(key)}`)
            }
          />
        </div>
      );
    }

    return (
      <div className='space-y-4'>
        <button
          type='button'
          onClick={() => router.push('/items')}
          className='text-sm font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          ← ジャンル一覧へ
        </button>
        {selectedTitle === undefined ? (
          <p className='text-sm text-gray-500'>
            このジャンルは見つかりませんでした（削除された可能性があります）。
          </p>
        ) : (
          <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
            <div className='p-3.5 sm:p-4 border-b border-gray-100 flex items-center justify-between'>
              <h4 className='text-sm font-bold text-gray-800'>
                {selectedTitle}
              </h4>
              <span className='text-xs text-gray-400'>
                {visibleItems.length}件
              </span>
            </div>
            {visibleItems.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                このジャンルの商品はまだありません。
              </p>
            ) : (
              <ItemTable
                items={visibleItems}
                genreNameById={genreNameById}
                showGenreColumn={genreKey === ALL_GENRE_KEY}
                isAdmin={isAdmin}
                onEdit={openItemForm}
                onDelete={handleDelete}
              />
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='space-y-8'>
      <div className='border-b border-gray-200 pb-3 flex items-start justify-between gap-4'>
        <div>
          <h2 className='flex items-center gap-1.5 text-lg sm:text-xl font-bold text-gray-900 tracking-tight'>
            {isManagingGenres ? 'ジャンルの管理' : '商品'}
            <HelpButton
              text={
                isManagingGenres
                  ? 'ジャンルの追加・名前や画像の変更・並べ替え'
                  : 'ジャンルごとの商品の販売価格・メモの管理'
              }
            />
          </h2>
        </div>
        {showBrowseActions && (
          <div className='flex shrink-0 flex-col-reverse sm:flex-row items-end sm:items-center gap-2'>
            <button
              type='button'
              onClick={() => {
                setActionError(null);
                setIsManagingGenres(true);
              }}
              className='rounded-lg border border-gray-200 bg-white text-sm font-semibold text-gray-600 px-3.5 py-2 hover:bg-gray-50 transition-colors'
            >
              ジャンルを管理
            </button>
            <button
              type='button'
              onClick={() => openItemForm('new')}
              className='rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 transition-colors'
            >
              ＋ 商品を登録
            </button>
          </div>
        )}
      </div>

      <ErrorMessage message={actionError} />

      {renderBody()}
    </div>
  );
}

export default function ItemsPage() {
  return (
    <Suspense fallback={<p className='p-6 text-sm text-gray-400'>読み込み中…</p>}>
      <ItemsPageContent />
    </Suspense>
  );
}
