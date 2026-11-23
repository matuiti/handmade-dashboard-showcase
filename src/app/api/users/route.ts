import { NextRequest, NextResponse } from 'next/server';
import {
  listUsers,
  createUser,
  type UserCreateInput,
} from '@/lib/data/users-repository';
import { requireAdmin } from '@/lib/auth/require-admin';

// Usersは他マスタと異なり、一覧（GET）も管理者限定にする。メールアドレス等の
// 個人情報を含むため（decisions/16参照）。
export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const users = await listUsers();
    return NextResponse.json({ ok: true, users });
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

    if (!body?.email || typeof body.email !== 'string') {
      return NextResponse.json(
        { ok: false, message: 'メールアドレスは必須です。' },
        { status: 400 },
      );
    }
    if (!body?.name || typeof body.name !== 'string') {
      return NextResponse.json(
        { ok: false, message: '名前は必須です。' },
        { status: 400 },
      );
    }

    const input: UserCreateInput = {
      email: body.email,
      name: body.name,
      role: body.role === 'admin' ? 'admin' : 'member',
    };

    const user = await createUser(input);
    return NextResponse.json({ ok: true, user }, { status: 201 });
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
