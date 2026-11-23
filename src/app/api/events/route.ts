import { NextRequest, NextResponse } from 'next/server';
import {
  listEvents,
  createEvent,
  type EventInput,
} from '@/lib/data/events-repository';
import {
  listEventImages,
  type EventImageLineInput,
} from '@/lib/data/event-images-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

// 一覧表・TOPカードで都度リクエストせず出せるよう、画像全件もあわせて返す
// （1回のリクエストで済ませる目的。items route と同じ方針）。
export async function GET() {
  try {
    const [events, images] = await Promise.all([
      listEvents(),
      listEventImages(),
    ]);
    return NextResponse.json({ ok: true, events, images });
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

export async function POST(request: NextRequest) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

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

    const { event, images } = await createEvent(input, imageLines);
    return NextResponse.json({ ok: true, event, images }, { status: 201 });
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
