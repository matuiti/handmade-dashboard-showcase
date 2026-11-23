import { NextRequest, NextResponse } from 'next/server';
import {
  updateSupplier,
  deleteSupplier,
  type SupplierInput,
} from '@/lib/data/suppliers-repository';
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
        { ok: false, message: '仕入先名は必須です。' },
        { status: 400 },
      );
    }

    const input: SupplierInput = {
      name: body.name,
      url: body.url ?? '',
      memo: body.memo ?? '',
    };

    const supplier = await updateSupplier(id, input);
    return NextResponse.json({ ok: true, supplier });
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
    await deleteSupplier(id);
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
