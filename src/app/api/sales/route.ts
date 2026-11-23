import { NextRequest, NextResponse } from 'next/server';
import { listSales, createSale, type SaleInput } from '@/lib/data/sales-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const sales = await listSales();
    return NextResponse.json({ ok: true, sales });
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

    const sale = await createSale(input);
    return NextResponse.json({ ok: true, sale }, { status: 201 });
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
