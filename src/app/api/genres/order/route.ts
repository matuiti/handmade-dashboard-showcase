import { NextRequest, NextResponse } from 'next/server';
import { reorderGenres } from '@/lib/data/genres-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

/**
 * ジャンルの並び順を変更する。body.ids に全ジャンルのidを新しい順番で渡す。
 */
export async function PUT(request: NextRequest) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const body = await request.json();
    if (
      !Array.isArray(body?.ids) ||
      body.ids.some((id: unknown) => typeof id !== 'string')
    ) {
      return NextResponse.json(
        { ok: false, message: '並び順の指定が不正です。' },
        { status: 400 },
      );
    }

    const genres = await reorderGenres(body.ids);
    return NextResponse.json({ ok: true, genres });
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
