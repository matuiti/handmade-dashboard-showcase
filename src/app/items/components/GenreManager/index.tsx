'use client';

import { useState, type FormEvent } from 'react';
import type { Genre, GenreInput } from '@/lib/data/genres-repository';
import {
  Field,
  ErrorMessage,
  ImageField,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  uploadImage,
} from '../FormParts';
import HelpButton from '@/components/ui/helpButton';
import { RowActionButton, RowActions } from '@/components/ui/rowActions';

// ジャンルの登録・編集フォーム（editingGenreがあれば編集モード）
function GenreForm({
  editingGenre,
  onSaved,
  onCancel,
}: {
  editingGenre: Genre | null;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(editingGenre?.name ?? '');
  const [imageUrl, setImageUrl] = useState(editingGenre?.imageUrl ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setSubmitError('ジャンル名は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // 画像は保存が確定したこのタイミングで初めてアップロードする（商品サムネイルと同じ方針）
      const input: GenreInput = {
        name,
        imageUrl: imageFile ? await uploadImage(imageFile) : imageUrl,
      };
      const url = editingGenre
        ? `/api/genres/${editingGenre.id}`
        : '/api/genres';
      const res = await fetch(url, {
        method: editingGenre ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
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
      <p className='text-sm font-semibold text-gray-900'>
        {editingGenre ? `「${editingGenre.name}」を編集` : 'ジャンルを追加'}
      </p>
      <Field label='ジャンル名' required>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder='例: ピアス'
        />
      </Field>
      <ImageField
        label='タイルの背景画像'
        imageUrl={imageUrl}
        imageFile={imageFile}
        onFileSelected={setImageFile}
        onRemove={() => {
          setImageUrl('');
          setImageFile(null);
        }}
        previewClassName='w-28 aspect-4/3'
      />
      <ErrorMessage message={submitError} />
      <div className='flex justify-end gap-2'>
        <button
          type='button'
          onClick={onCancel}
          className={secondaryButtonClass}
        >
          キャンセル
        </button>
        <button
          type='submit'
          disabled={isSubmitting}
          className={primaryButtonClass}
        >
          {isSubmitting ? '保存中…' : editingGenre ? '更新する' : '追加する'}
        </button>
      </div>
    </form>
  );
}

const arrowButtonClass =
  'size-8 rounded-lg border border-gray-200 text-gray-500 text-sm hover:bg-gray-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors';

/**
 * ジャンルの追加・名前/画像の変更・削除・並べ替えを行う画面（管理者のみ）。
 * 並び順はそのまま商品ページのタイルの並び順になる。
 */
export function GenreManager({
  genres,
  countByGenreId,
  onChanged,
  onBack,
}: {
  genres: Genre[];
  countByGenreId: Map<string, number>;
  onChanged: () => Promise<void>;
  onBack: () => void;
}) {
  const [formTarget, setFormTarget] = useState<Genre | 'new' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // 削除・並べ替えはシート全体を書き直すため、処理中に次の操作を受け付けると結果がぶつかる。
  // 1つ終わるまで他の操作ボタンを押せないようにする
  const [isBusy, setIsBusy] = useState(false);

  const handleSaved = async () => {
    setFormTarget(null);
    await onChanged();
  };

  const handleDelete = async (genre: Genre) => {
    const count = countByGenreId.get(genre.id) ?? 0;
    const message =
      count > 0
        ? `「${genre.name}」を削除しますか？\nこのジャンルの商品${count}種は「未分類」に戻ります（商品自体は消えません）。`
        : `「${genre.name}」を削除しますか？`;
    if (!window.confirm(message)) return;
    setIsBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/genres/${genre.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.message ?? '削除に失敗しました。');
      await onChanged();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '削除に失敗しました。',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const ids = genres.map((g) => g.id);
    const target = index + direction;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setIsBusy(true);
    setActionError(null);
    try {
      const res = await fetch('/api/genres/order', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!data.ok)
        throw new Error(data.message ?? '並べ替えに失敗しました。');
      await onChanged();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : '並べ替えに失敗しました。',
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between gap-3'>
        <button
          type='button'
          onClick={onBack}
          className='text-sm font-semibold text-ocean-600 hover:text-ocean-800 transition-colors'
        >
          ← 商品に戻る
        </button>
        {!formTarget && (
          <button
            type='button'
            onClick={() => setFormTarget('new')}
            className={`shrink-0 ${primaryButtonClass}`}
          >
            ＋ ジャンルを追加
          </button>
        )}
      </div>

      {formTarget ? (
        <GenreForm
          key={formTarget === 'new' ? 'new' : formTarget.id}
          editingGenre={formTarget === 'new' ? null : formTarget}
          onSaved={handleSaved}
          onCancel={() => setFormTarget(null)}
        />
      ) : (
        <>
          <ErrorMessage message={actionError} />
          <div className='bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden'>
            <div className='p-3.5 sm:p-4 border-b border-gray-100'>
              <h4 className='flex items-center gap-1.5 text-sm font-bold text-gray-800'>
                ジャンル
                <HelpButton text='ここでの並び順が、商品ページのタイルの並び順になります' />
              </h4>
            </div>
            {genres.length === 0 ? (
              <p className='p-6 text-sm text-gray-400'>
                まだジャンルがありません。「＋ ジャンルを追加」から登録してください。
              </p>
            ) : (
              <ul className='divide-y divide-gray-100'>
                {genres.map((genre, index) => (
                  <li
                    key={genre.id}
                    className='flex items-center gap-3 px-3.5 py-3 sm:px-4'
                  >
                    <div className='flex flex-col gap-1'>
                      <button
                        type='button'
                        aria-label='上へ'
                        disabled={index === 0 || isBusy}
                        onClick={() => handleMove(index, -1)}
                        className={arrowButtonClass}
                      >
                        ↑
                      </button>
                      <button
                        type='button'
                        aria-label='下へ'
                        disabled={index === genres.length - 1 || isBusy}
                        onClick={() => handleMove(index, 1)}
                        className={arrowButtonClass}
                      >
                        ↓
                      </button>
                    </div>
                    {genre.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={genre.imageUrl}
                        alt=''
                        className='w-20 aspect-4/3 shrink-0 rounded-lg object-cover border border-gray-200'
                      />
                    ) : (
                      <div className='w-20 aspect-4/3 shrink-0 rounded-lg bg-linear-to-br from-pastel-pink to-pastel-lavender' />
                    )}
                    <div className='min-w-0 flex-1'>
                      <p className='text-sm font-semibold text-gray-900 break-all'>
                        {genre.name}
                      </p>
                      <p className='text-xs text-gray-400'>
                        {countByGenreId.get(genre.id) ?? 0}種
                      </p>
                      <RowActions className='mt-1'>
                        <RowActionButton
                          variant='edit'
                          onClick={() => setFormTarget(genre)}
                        >
                          編集
                        </RowActionButton>
                        <RowActionButton
                          variant='delete'
                          disabled={isBusy}
                          onClick={() => handleDelete(genre)}
                        >
                          削除
                        </RowActionButton>
                      </RowActions>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
