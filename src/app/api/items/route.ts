import { NextRequest, NextResponse } from 'next/server';
import {
  listItems,
  createItem,
  type ItemInput,
} from '@/lib/data/items-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const items = await listItems();
    return NextResponse.json({ ok: true, items });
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

    const item = await createItem(input);
    return NextResponse.json({ ok: true, item }, { status: 201 });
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
