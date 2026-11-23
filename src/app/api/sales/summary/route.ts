import { NextResponse } from 'next/server';
import { getMonthlySalesSummary } from '@/lib/data/sales-summary';

export async function GET() {
  try {
    const months = await getMonthlySalesSummary();
    return NextResponse.json({ ok: true, months });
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
