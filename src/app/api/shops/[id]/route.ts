import { NextRequest, NextResponse } from 'next/server';
import {
  updateShop,
  deleteShop,
  type ShopInput,
} from '@/lib/data/shops-repository';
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

    if (!body?.shopName || typeof body.shopName !== 'string') {
      return NextResponse.json(
        { ok: false, message: '店舗名は必須です。' },
        { status: 400 },
      );
    }

    const input: ShopInput = {
      shopName: body.shopName,
      commissionRate: Number(body.commissionRate) || 0,
      membershipFee: Number(body.membershipFee) || 0,
      closingDay: body.closingDay ?? '',
      tel: body.tel ?? '',
      address: body.address ?? '',
      contractStartedAt: body.contractStartedAt ?? '',
      contractEndedAt: body.contractEndedAt ?? '',
      managerInfo: {
        name: body.managerInfo?.name ?? '',
        tel: body.managerInfo?.tel ?? '',
        memo: body.managerInfo?.memo ?? '',
      },
      memo: body.memo ?? '',
      depositCycle: body.depositCycle ?? '',
      lastVisitedAt: body.lastVisitedAt ?? '',
      salesMergedIntoShopId:
        typeof body.salesMergedIntoShopId === 'string'
          ? body.salesMergedIntoShopId
          : '',
    };

    const shop = await updateShop(id, input);
    return NextResponse.json({ ok: true, shop });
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
    await deleteShop(id);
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
