import { NextRequest, NextResponse } from 'next/server';
import { listIdeas, createIdea, type Idea } from '@/lib/data/ideas-repository';
import { listUsers } from '@/lib/data/users-repository';
import { auth } from '@/auth';
import {
  TASK_USER_BADGE_COLORS,
  hashStringToIndex,
} from '@/lib/task-user-badge';

/**
 * 一覧では登録者(who=メールアドレス)ではなく名前で表示したいが、Usersの一覧（GET）
 * 自体は個人情報を含むためadmin限定（decisions/16）。そこでこのAPIルート内でだけ
 * サーバー側でIdea.who→Userの名前・色番号を解決し、`whoName`・`whoColorIndex`として
 * 返す（tasksの`withWhoName`と同じパターン。src/app/api/tasks/route.ts参照。TOPの
 * TasksSectionと同じ色バッジをIdeasSectionでも使い、表示の統一感を出すため）。
 */
async function withWhoName(ideas: Idea[]) {
  const users = [...(await listUsers())].sort((a, b) =>
    a.email.localeCompare(b.email),
  );
  const nameByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.name]));
  const colorIndexByEmail = new Map(
    users.map((u, index) => [u.email.toLowerCase(), index]),
  );
  return ideas.map((idea) => {
    const key = idea.who.toLowerCase();
    return {
      ...idea,
      whoName: nameByEmail.get(key) || idea.who,
      whoColorIndex:
        colorIndexByEmail.get(key) ??
        hashStringToIndex(idea.who, TASK_USER_BADGE_COLORS.length),
    };
  });
}

export async function GET() {
  try {
    const ideas = await listIdeas();
    return NextResponse.json({ ok: true, ideas: await withWhoName(ideas) });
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
    // Ideaは新規登録もmember含む全員可能（decisions/36）。ログイン済みであることは
    // proxy.ts（全ページ・全APIをログイン必須にしている）で既に保証されているため、
    // ここではセッションから登録者を取得するだけでよい（requireAdminは呼ばない）。
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json(
        { ok: false, message: 'ログインが必要です。' },
        { status: 401 },
      );
    }

    const body = await request.json();

    if (!body?.idea || typeof body.idea !== 'string' || !body.idea.trim()) {
      return NextResponse.json(
        { ok: false, message: 'アイデアの内容は必須です。' },
        { status: 400 },
      );
    }

    const idea = await createIdea({
      who: session.user.email,
      idea: body.idea,
    });
    return NextResponse.json({ ok: true, idea }, { status: 201 });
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
