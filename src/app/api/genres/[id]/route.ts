import { NextRequest, NextResponse } from 'next/server';
import {
  updateGenre,
  deleteGenre,
  type GenreInput,
} from '@/lib/data/genres-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const { id } = await params;
    const body = await request.json();

    if (!body?.name || typeof body.name !== 'string' || !body.name.trim()) {
      return NextResponse.json(
        { ok: false, message: 'ジャンル名は必須です。' },
        { status: 400 },
      );
    }

    const input: GenreInput = {
      name: body.name.trim(),
      imageUrl: typeof body.imageUrl === 'string' ? body.imageUrl : '',
    };

    const genre = await updateGenre(id, input);
    return NextResponse.json({ ok: true, genre });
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

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const { id } = await params;
    await deleteGenre(id);
    return NextResponse.json({ ok: true });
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
