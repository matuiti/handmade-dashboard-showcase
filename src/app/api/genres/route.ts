import { NextRequest, NextResponse } from 'next/server';
import {
  listGenres,
  createGenre,
  type GenreInput,
} from '@/lib/data/genres-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const genres = await listGenres();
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

export async function POST(request: NextRequest) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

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

    const genre = await createGenre(input);
    return NextResponse.json({ ok: true, genre }, { status: 201 });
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
