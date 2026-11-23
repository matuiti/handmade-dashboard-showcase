'use client';

import { useEffect, useMemo } from 'react';

// 商品ページ内のフォーム（商品・ジャンル）で共通に使う部品。
// suppliers/page.tsx とトーンを揃えたスタイル定義
export const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/40 focus:border-brand-400 transition-colors';

const labelClass = 'text-xs font-semibold text-gray-500';

export const primaryButtonClass =
  'rounded-lg bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors';

export const secondaryButtonClass =
  'rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-50 transition-colors';

export function Field({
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

export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className='text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2'>
      {message}
    </p>
  );
}

/**
 * 選択済み（未保存）の画像ファイルをGoogle Driveへアップロードし、表示用URLを返す。
 * 商品サムネイル・ジャンル画像とも同じアップロード先（/api/items/thumbnail）を使う。
 */
export async function uploadImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/items/thumbnail', {
    method: 'POST',
    body: formData,
  });
  const data = await res.json();
  if (!data.ok)
    throw new Error(data.message ?? '画像のアップロードに失敗しました。');
  return data.url;
}

/**
 * 画像のアップロード欄（商品サムネイル・ジャンルのタイル背景画像）。
 *
 * ファイル選択時点ではDriveへアップロードせず、ブラウザ内だけでプレビューする
 * （URL.createObjectURLでのローカルプレビュー）。実際のアップロードはフォーム保存時に
 * まとめて行う。選択直後にアップロードしてしまうと、フォームをキャンセルした場合でも
 * Driveに画像だけが残り続けてしまうため（decisions/23）。
 */
export function ImageField({
  label,
  imageUrl,
  imageFile,
  onFileSelected,
  onRemove,
  previewClassName = 'size-16',
}: {
  label: string;
  imageUrl: string;
  imageFile: File | null;
  onFileSelected: (file: File) => void;
  onRemove: () => void;
  previewClassName?: string;
}) {
  const previewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : null),
    [imageFile],
  );
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const displayUrl = previewUrl ?? imageUrl;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onFileSelected(file);
  };

  return (
    <Field label={label}>
      <div className='flex items-center gap-3'>
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt=''
            className={`${previewClassName} shrink-0 rounded-lg object-cover border border-gray-200`}
          />
        ) : (
          <div
            className={`${previewClassName} shrink-0 rounded-lg bg-gray-50 border border-dashed border-gray-200`}
          />
        )}
        <div className='flex flex-col gap-1 min-w-0'>
          <input
            type='file'
            accept='image/png,image/jpeg,image/webp,image/gif'
            onChange={handleFileChange}
            className='text-xs text-gray-500 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700 hover:file:bg-brand-100'
          />
          {imageFile && (
            <span className='text-xs text-gray-400'>
              保存するとアップロードされます
            </span>
          )}
          {displayUrl && (
            <button
              type='button'
              onClick={onRemove}
              className='text-xs text-red-600 hover:text-red-800 transition-colors self-start'
            >
              画像を削除
            </button>
          )}
        </div>
      </div>
    </Field>
  );
}
