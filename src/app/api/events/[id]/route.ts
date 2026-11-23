import { NextRequest, NextResponse } from 'next/server';
import {
  getEventWithImages,
  updateEvent,
  deleteEvent,
  type EventInput,
} from '@/lib/data/events-repository';
import type { EventImageLineInput } from '@/lib/data/event-images-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

// イベントの売上（decisions/53）。空欄・未指定は「未記録」としてnullにし、0とは区別する。
// 0以上の数値でなければinvalidを返す（呼び出し側で400にする）。
function toOptionalSalesNumber(value: unknown): number | null | 'invalid' {
  if (value === undefined || value === null || value === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) && num >= 0 ? num : 'invalid';
}

function toImageLines(body: unknown): EventImageLineInput[] {
  if (!Array.isArray(body)) return [];
  return body
    .filter(
      (line): line is { url?: unknown; memo?: unknown } =>
        typeof line === 'object' && line !== null,
    )
    .map((line) => ({
      url: typeof line.url === 'string' ? line.url : '',
      memo: typeof line.memo === 'string' ? line.memo : '',
    }))
    .filter((line) => line.url);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const result = await getEventWithImages(id);
    if (!result) {
      return NextResponse.json(
        { ok: false, message: '指定されたイベントが見つかりません。' },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, ...result });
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
        { ok: false, message: 'イベント名は必須です。' },
        { status: 400 },
      );
    }
    if (!body?.startDate || !body?.endDate) {
      return NextResponse.json(
        { ok: false, message: '開催期間（開始日・終了日）は必須です。' },
        { status: 400 },
      );
    }

    const salesAmount = toOptionalSalesNumber(body.salesAmount);
    const salesQuantity = toOptionalSalesNumber(body.salesQuantity);
    const salesExpenses = toOptionalSalesNumber(body.salesExpenses);
    if (
      salesAmount === 'invalid' ||
      salesQuantity === 'invalid' ||
      salesExpenses === 'invalid'
    ) {
      return NextResponse.json(
        {
          ok: false,
          message: '売上金額・個数・諸経費は0以上の数値で入力してください。',
        },
        { status: 400 },
      );
    }

    const input: EventInput = {
      name: body.name,
      startDate: body.startDate,
      endDate: body.endDate,
      where: typeof body.where === 'string' ? body.where : '',
      venueContact:
        typeof body.venueContact === 'string' ? body.venueContact : '',
      personInCharge:
        typeof body.personInCharge === 'string' ? body.personInCharge : '',
      personContact:
        typeof body.personContact === 'string' ? body.personContact : '',
      memo: typeof body.memo === 'string' ? body.memo : '',
      salesAmount,
      salesQuantity,
      salesExpenses,
    };
    const imageLines = toImageLines(body.images);

    const { event, images } = await updateEvent(id, input, imageLines);
    return NextResponse.json({ ok: true, event, images });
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
    await deleteEvent(id);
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
