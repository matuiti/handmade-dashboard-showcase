'use client';

import { useState, type FormEvent } from 'react';
import type { Item, ItemInput } from '@/lib/data/items-repository';
import type { Genre } from '@/lib/data/genres-repository';
import {
  Field,
  ErrorMessage,
  ImageField,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  uploadImage,
} from '../FormParts';

type ItemFormState = {
  name: string;
  price: number;
  memo: string;
  genreId: string; // 未分類は空文字
  thumbnailUrl: string; // 保存済みの画像URL（未選択・削除時は空文字）
  thumbnailFile: File | null; // 選択したが未保存のファイル（保存時にだけDriveへアップロードする）
};

/**
 * 商品の登録・編集フォーム。新規登録・既存商品の編集の両方をこの1コンポーネントで扱う
 * （editingItemがあれば編集モード）。defaultGenreId は、ジャンルを開いた状態から新規登録した
 * 時にそのジャンルを最初から選んでおくためのもの。
 */
export function ItemForm({
  editingItem,
  genres,
  defaultGenreId,
  onSaved,
  onCancel,
}: {
  editingItem: Item | null;
  genres: Genre[];
  defaultGenreId: string;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<ItemFormState>(
    editingItem
      ? {
          name: editingItem.name,
          price: editingItem.price,
          memo: editingItem.memo,
          // 削除済みジャンルを指している場合は未分類として扱う
          genreId: genres.some((g) => g.id === editingItem.genreId)
            ? editingItem.genreId
            : '',
          thumbnailUrl: editingItem.thumbnailUrl,
          thumbnailFile: null,
        }
      : {
          name: '',
          price: 0,
          memo: '',
          genreId: defaultGenreId,
          thumbnailUrl: '',
          thumbnailFile: null,
        },
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setSubmitError('商品名は必須です。');
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      // サムネイル画像は選択時点ではアップロードしていない（キャンセル時にDriveへ
      // 無駄なファイルが残らないよう、保存が確定したこのタイミングで初めてアップロードする）
      const thumbnailUrl = form.thumbnailFile
        ? await uploadImage(form.thumbnailFile)
        : form.thumbnailUrl;

      const input: ItemInput = {
        name: form.name,
        price: Number(form.price) || 0,
        memo: form.memo,
        thumbnailUrl,
        genreId: form.genreId,
      };
      const url = editingItem ? `/api/items/${editingItem.id}` : '/api/items';
      const method = editingItem ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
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
      <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
        <Field label='商品名' required>
          <input
            className={inputClass}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder='例: 花柄ミニポーチ'
          />
        </Field>
        <Field label='販売価格（円）'>
          <input
            type='number'
            min={0}
            step='1'
            className={inputClass}
            value={form.price === 0 ? '' : form.price}
            onChange={(e) =>
              setForm((f) => ({ ...f, price: Number(e.target.value) || 0 }))
            }
          />
        </Field>
        <Field label='ジャンル'>
          <select
            className={inputClass}
            value={form.genreId}
            onChange={(e) => setForm((f) => ({ ...f, genreId: e.target.value }))}
          >
            <option value=''>未分類</option>
            {genres.map((genre) => (
              <option key={genre.id} value={genre.id}>
                {genre.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <ImageField
        label='サムネイル画像'
        imageUrl={form.thumbnailUrl}
        imageFile={form.thumbnailFile}
        onFileSelected={(file) =>
          setForm((f) => ({ ...f, thumbnailFile: file }))
        }
        onRemove={() =>
          setForm((f) => ({ ...f, thumbnailUrl: '', thumbnailFile: null }))
        }
      />

      <Field label='メモ'>
        <textarea
          className={`${inputClass} min-h-16 resize-y`}
          value={form.memo}
          onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
        />
      </Field>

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
          {isSubmitting ? '保存中…' : editingItem ? '更新する' : '登録する'}
        </button>
      </div>
    </form>
  );
}
