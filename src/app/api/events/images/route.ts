import { NextRequest, NextResponse } from 'next/server';
import { uploadThumbnail } from '@/lib/data/drive-client';
import { requireAdmin } from '@/lib/auth/require-admin';

/**
 * イベント画像のアップロード専用エンドポイント（商品サムネイルの
 * /api/items/thumbnail と同じ方式・実装パターン。decisions/23参照）。
 * イベントの登録・編集（POST/PUT /api/events）とは別に、フォーム保存時に
 * 新規追加された画像ファイルだけをここでアップロードし、返ってきたURLを
 * イベント本体の保存リクエストに含める。
 */
export async function POST(request: NextRequest) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, message: '画像ファイルが見つかりません。' },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadThumbnail(
      `${Date.now()}_${file.name}`,
      file.type,
      buffer,
    );

    return NextResponse.json({ ok: true, url });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        message: error instanceof Error ? error.message : '不明なエラー',
      },
      { status: 500 },
    );
  }
}
