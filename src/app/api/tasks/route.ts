import { NextRequest, NextResponse } from 'next/server';
import {
  listTasks,
  createTask,
  type Task,
  type TaskInput,
  type TaskState,
} from '@/lib/data/tasks-repository';
import { listUsers } from '@/lib/data/users-repository';
import { auth } from '@/auth';
import { TASK_USER_BADGE_COLORS, hashStringToIndex } from '@/lib/task-user-badge';

const VALID_STATES: TaskState[] = [
  'ready',
  'doing',
  'confirmation_waiting',
  'pause',
  'done',
];

/**
 * 一覧では担当者(who=メールアドレス)ではなく名前・色付きラベルで表示したいが、
 * Usersの一覧（GET）自体は個人情報を含むためadmin限定（decisions/16）。そこでこの
 * APIルート内でだけサーバー側でTask.who→Userの名前・色を解決し、`whoName`・
 * `whoColorIndex`として付与して返す（member含む全員がTaskを閲覧できる仕様上、
 * 担当者名の表示自体は問題ない）。
 *
 * 色はUsersシートをメールアドレス順に並べた位置をそのまま使うため、Usersに
 * 登録されているメンバー同士では必ず異なる色になる（該当ユーザーが見つからない
 * 場合のみ、ハッシュ値でフォールバックする）。
 */
async function withWhoName(tasks: Task[]) {
  const users = [...(await listUsers())].sort((a, b) =>
    a.email.localeCompare(b.email),
  );
  const nameByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.name]));
  const colorIndexByEmail = new Map(
    users.map((u, index) => [u.email.toLowerCase(), index]),
  );
  return tasks.map((task) => {
    const key = task.who.toLowerCase();
    return {
      ...task,
      whoName: nameByEmail.get(key) || task.who,
      whoColorIndex:
        colorIndexByEmail.get(key) ??
        hashStringToIndex(task.who, TASK_USER_BADGE_COLORS.length),
    };
  });
}

export async function GET() {
  try {
    const tasks = await listTasks();
    return NextResponse.json({ ok: true, tasks: await withWhoName(tasks) });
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
    // タスクの新規登録はmember含む全員可能（担当者はadminなら誰にでも割り当てられるが、
    // memberは自分自身のタスクとしてのみ登録できる。ログイン中の本人と異なるwhoを
    // 指定してきた場合は、サーバー側で強制的に本人のメールアドレスに上書きする）。
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json(
        { ok: false, message: 'ログインが必要です。' },
        { status: 401 },
      );
    }
    const isAdmin = session.user.role === 'admin';

    const body = await request.json();

    if (isAdmin) {
      if (!body?.who || typeof body.who !== 'string') {
        return NextResponse.json(
          { ok: false, message: '担当者は必須です。' },
          { status: 400 },
        );
      }
    } else {
      body.who = session.user.email;
    }
    if (!body?.what || typeof body.what !== 'string' || !body.what.trim()) {
      return NextResponse.json(
        { ok: false, message: 'タスク名は必須です。' },
        { status: 400 },
      );
    }
    if (!VALID_STATES.includes(body?.state)) {
      return NextResponse.json(
        { ok: false, message: '進行ステータスの指定が不正です。' },
        { status: 400 },
      );
    }

    const input: TaskInput = {
      who: body.who,
      what: body.what,
      state: body.state,
      memo: body.memo ?? '',
    };

    const task = await createTask(input);
    return NextResponse.json({ ok: true, task }, { status: 201 });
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
