import { NextRequest, NextResponse } from 'next/server';
import {
  findTaskById,
  updateTask,
  deleteTask,
  type TaskInput,
  type TaskState,
} from '@/lib/data/tasks-repository';
import { auth } from '@/auth';
import { requireAdminOrOwner } from '@/lib/auth/require-admin';

const VALID_STATES: TaskState[] = [
  'ready',
  'doing',
  'confirmation_waiting',
  'pause',
  'done',
];

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const existing = await findTaskById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, message: '指定されたタスクが見つかりません。' },
        { status: 404 },
      );
    }

    const denied = await requireAdminOrOwner(existing.who);
    if (denied) return denied;

    const session = await auth();
    const isAdmin = session?.user?.role === 'admin';

    const body = await request.json();

    if (!VALID_STATES.includes(body?.state)) {
      return NextResponse.json(
        { ok: false, message: '進行ステータスの指定が不正です。' },
        { status: 400 },
      );
    }

    // 担当者(who)・タスク名(what)の変更はadmin限定。memberは自分のステータス・タスク内容(memo)のみ変更できる
    const input: TaskInput = isAdmin
      ? {
          who: typeof body.who === 'string' && body.who ? body.who : existing.who,
          what:
            typeof body.what === 'string' && body.what.trim()
              ? body.what
              : existing.what,
          state: body.state,
          memo: body.memo ?? '',
        }
      : {
          who: existing.who,
          what: existing.what,
          state: body.state,
          memo: body.memo ?? existing.memo,
        };

    const task = await updateTask(id, input);
    return NextResponse.json({ ok: true, task });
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
    const existing = await findTaskById(id);
    if (!existing) {
      return NextResponse.json(
        { ok: false, message: '指定されたタスクが見つかりません。' },
        { status: 404 },
      );
    }

    const denied = await requireAdminOrOwner(existing.who);
    if (denied) return denied;

    await deleteTask(id);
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
