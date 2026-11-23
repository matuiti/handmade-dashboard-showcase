import { NextRequest, NextResponse } from 'next/server';
import {
  updateItem,
  deleteItem,
  type ItemInput,
} from '@/lib/data/items-repository';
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

    if (!body?.name || typeof body.name !== 'string') {
      return NextResponse.json(
        { ok: false, message: '商品名は必須です。' },
        { status: 400 },
      );
    }

    const input: ItemInput = {
      name: body.name,
      price: Number(body.price) || 0,
      memo: body.memo ?? '',
      thumbnailUrl: typeof body.thumbnailUrl === 'string' ? body.thumbnailUrl : '',
      genreId: typeof body.genreId === 'string' ? body.genreId : '',
    };

    const item = await updateItem(id, input);
    return NextResponse.json({ ok: true, item });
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
    await deleteItem(id);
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
