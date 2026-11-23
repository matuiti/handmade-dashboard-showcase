import { NextRequest, NextResponse } from 'next/server';
import {
  listPurchaseMemos,
  createPurchaseMemo,
  type PurchaseMemoInput,
} from '@/lib/data/purchase-memos-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const memos = await listPurchaseMemos();
    return NextResponse.json({ ok: true, memos });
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

    if (!body?.note || typeof body.note !== 'string' || !body.note.trim()) {
      return NextResponse.json(
        { ok: false, message: 'メモ内容は必須です。' },
        { status: 400 },
      );
    }

    const input: PurchaseMemoInput = { note: body.note };
    const memo = await createPurchaseMemo(input);
    return NextResponse.json({ ok: true, memo }, { status: 201 });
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
