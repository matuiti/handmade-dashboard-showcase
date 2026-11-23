import { NextRequest, NextResponse } from 'next/server';
import { uploadThumbnail } from '@/lib/data/drive-client';
import { requireAdmin } from '@/lib/auth/require-admin';

/**
 * 商品サムネイル画像のアップロード専用エンドポイント。ジャンルのタイル背景画像（decisions/43）も
 * 同じDriveフォルダへこのエンドポイント経由でアップロードする。
 * フォーム側は保存が確定した時点でまずここへアップロードし、返ってきたURLを
 * 商品・ジャンルの登録・更新（POST/PUT）に渡す（decisions/23）。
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
