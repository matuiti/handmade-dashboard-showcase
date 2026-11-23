import { NextRequest, NextResponse } from 'next/server';
import {
  findIdeaById,
  updateIdea,
  deleteIdea,
} from '@/lib/data/ideas-repository';
import { requireAdminOrOwner } from '@/lib/auth/require-admin';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const existing = await findIdeaById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, message: '指定されたアイデアが見つかりません。' },
        { status: 404 },
      );
    }

    const denied = await requireAdminOrOwner(existing.who);
    if (denied) return denied;

    const body = await request.json();
    if (!body?.idea || typeof body.idea !== 'string' || !body.idea.trim()) {
      return NextResponse.json(
        { ok: false, message: 'アイデアの内容は必須です。' },
        { status: 400 },
      );
    }

    const idea = await updateIdea(id, body.idea);
    return NextResponse.json({ ok: true, idea });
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
    const { id } = await params;
    const existing = await findIdeaById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, message: '指定されたアイデアが見つかりません。' },
        { status: 404 },
      );
    }

    const denied = await requireAdminOrOwner(existing.who);
    if (denied) return denied;

    await deleteIdea(id);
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
