import { NextRequest, NextResponse } from 'next/server';
import { listShops, createShop, type ShopInput } from '@/lib/data/shops-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

export async function GET() {
  try {
    const shops = await listShops();
    return NextResponse.json({ ok: true, shops });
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

    const shop = await createShop(input);
    return NextResponse.json({ ok: true, shop }, { status: 201 });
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
