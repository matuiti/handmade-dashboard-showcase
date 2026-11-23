import { NextRequest, NextResponse } from 'next/server';
import {
  updatePurchaseMemo,
  deletePurchaseMemo,
  type PurchaseMemoInput,
} from '@/lib/data/purchase-memos-repository';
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

    if (!body?.note || typeof body.note !== 'string' || !body.note.trim()) {
      return NextResponse.json(
        { ok: false, message: 'メモ内容は必須です。' },
        { status: 400 },
      );
    }

    const input: PurchaseMemoInput = { note: body.note };
    const memo = await updatePurchaseMemo(id, input);
    return NextResponse.json({ ok: true, memo });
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
    await deletePurchaseMemo(id);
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
