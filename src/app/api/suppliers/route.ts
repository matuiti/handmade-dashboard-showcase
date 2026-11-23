import { NextRequest, NextResponse } from 'next/server';
import {
  listSuppliers,
  createSupplier,
  type SupplierInput,
} from '@/lib/data/suppliers-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const suppliers = await listSuppliers();
    return NextResponse.json({ ok: true, suppliers });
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
        { ok: false, message: '仕入先名は必須です。' },
        { status: 400 },
      );
    }

    const input: SupplierInput = {
      name: body.name,
      url: body.url ?? '',
      memo: body.memo ?? '',
    };

    const supplier = await createSupplier(input);
    return NextResponse.json({ ok: true, supplier }, { status: 201 });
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
