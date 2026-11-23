import { NextRequest, NextResponse } from 'next/server';
import {
  updateSale,
  deleteSale,
  type SaleInput,
} from '@/lib/data/sales-repository';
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

    if (!body?.shopId || typeof body.shopId !== 'string') {
      return NextResponse.json(
        { ok: false, message: '店舗の指定は必須です。' },
        { status: 400 },
      );
    }
    if (!body?.targetMonth || typeof body.targetMonth !== 'string') {
      return NextResponse.json(
        { ok: false, message: '対象月は必須です。' },
        { status: 400 },
      );
    }

    const input: SaleInput = {
      shopId: body.shopId,
      targetMonth: body.targetMonth,
      quantity: Number(body.quantity) || 0,
      totalSales: Number(body.totalSales) || 0,
      otherExpenses: Number(body.otherExpenses) || 0,
      memo: body.memo ?? '',
    };

    const sale = await updateSale(id, input);
    return NextResponse.json({ ok: true, sale });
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
    await deleteSale(id);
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
