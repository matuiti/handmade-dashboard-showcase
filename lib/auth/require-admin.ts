import { NextResponse } from 'next/server';
import { auth } from '@/auth';

/**
 * マスタ編集系（POST/PUT）のAPIルートで使う、サーバー側の再チェック。
 * docs/01-login.md の「4（サーバー側の再チェック）が本当の安全対策」に対応する。
 * admin以外なら403のNextResponseを返し、adminなら呼び出し元にnullを返す。
 */
export async function requireAdmin(): Promise<NextResponse | null> {
  const session = await auth();
  if (session?.user?.role !== 'admin') {
    return NextResponse.json(
      { ok: false, message: '権限がありません。' },
      { status: 403 },
    );
  }
  return null;
}

/**
 * 「admin=全件OK、member=自分が担当のデータのみOK」という権限パターン用の再チェック。
 * TASKS（ステータス変更・削除）で初めて使う形。ログイン中のメールアドレスを返し、
 * adminでも本人でもなければ403のNextResponseを返す。
 */
export async function requireAdminOrOwner(
  ownerEmail: string,
): Promise<NextResponse | null> {
  const session = await auth();
  const isAdmin = session?.user?.role === 'admin';
  const isOwner =
    !!session?.user?.email &&
    session.user.email.toLowerCase() === ownerEmail.toLowerCase();
  if (!isAdmin && !isOwner) {
    return NextResponse.json(
      { ok: false, message: '権限がありません。' },
      { status: 403 },
    );
  }
  return null;
}
