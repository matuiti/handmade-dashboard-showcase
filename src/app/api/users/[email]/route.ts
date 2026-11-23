import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  updateUser,
  deleteUser,
  type UserUpdateInput,
} from '@/lib/data/users-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

// Users管理画面(/users)へは管理者しか入れないため、自分自身を削除・降格すると
// 二度とこの画面から管理者を操作できなくなる（結局スプレッドシート直接編集に
// 逆戻りする）。これを避けるため、自分自身に対する破壊的な操作はサーバー側で拒否する
// （decisions/16参照）。
function isSelf(sessionEmail: string | null | undefined, targetEmail: string) {
  return !!sessionEmail && sessionEmail.toLowerCase() === targetEmail.toLowerCase();
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ email: string }> },
) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const { email } = await params;
    const body = await request.json();

    if (!body?.name || typeof body.name !== 'string') {
      return NextResponse.json(
        { ok: false, message: '名前は必須です。' },
        { status: 400 },
      );
    }

    const role: 'admin' | 'member' = body.role === 'admin' ? 'admin' : 'member';

    const session = await auth();
    if (isSelf(session?.user?.email, email) && role !== 'admin') {
      return NextResponse.json(
        {
          ok: false,
          message: '自分自身の役割をmemberに変更することはできません。',
        },
        { status: 400 },
      );
    }

    const input: UserUpdateInput = { name: body.name, role };
    const user = await updateUser(email, input);
    return NextResponse.json({ ok: true, user });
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
  { params }: { params: Promise<{ email: string }> },
) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const { email } = await params;

    const session = await auth();
    if (isSelf(session?.user?.email, email)) {
      return NextResponse.json(
        { ok: false, message: '自分自身を削除することはできません。' },
        { status: 400 },
      );
    }

    await deleteUser(email);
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
