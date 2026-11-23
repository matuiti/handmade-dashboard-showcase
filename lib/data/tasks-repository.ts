/**
 * タスク（Task）のデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Taskデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 2026/08/12、decisions/36を受けコメント機能（TaskComment）は廃止し、
 * 「誰が・何を・どのステータスで進めているか」の一覧性のみに絞った（docs/04-data-model.md参照）。
 * 2026/08/13、一覧に最終更新時刻を出したいという要望を受け`updatedAt`を追加した。
 *
 * スプレッドシート「Tasks」シートの列構成（1行目はヘッダー行）:
 * A:id  B:who  C:what  D:state  E:memo  F:createdAt  G:updatedAt
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';

const SHEET_NAME = 'Tasks';
const DATA_RANGE = `${SHEET_NAME}!A2:G`;

export type TaskState =
  | 'ready'
  | 'doing'
  | 'confirmation_waiting'
  | 'pause'
  | 'done';

export type Task = {
  id: string;
  who: string; // 担当者のUser.email
  what: string;
  state: TaskState;
  memo: string;
  createdAt: Date;
  updatedAt: Date; // ステータス変更・編集のたびにサーバー側で更新する
};

/** 新規登録時にフォームから受け取る入力値。id・createdAt・updatedAt はサーバー側で採番する。 */
export type TaskInput = {
  who: string;
  what: string;
  state: TaskState;
  memo: string;
};

const VALID_STATES: TaskState[] = [
  'ready',
  'doing',
  'confirmation_waiting',
  'pause',
  'done',
];

function toState(value: string): TaskState {
  return (VALID_STATES as string[]).includes(value)
    ? (value as TaskState)
    : 'ready';
}

function rowToTask(row: string[]): Task {
  const [id, who, what, state, memo, createdAt, updatedAt] = row;
  return {
    id: id ?? '',
    who: who ?? '',
    what: what ?? '',
    state: toState(state ?? ''),
    memo: memo ?? '',
    createdAt: createdAt ? new Date(createdAt) : new Date(0),
    // 移行前データ（updatedAt列がまだ無い行）はcreatedAtで代用する
    updatedAt: updatedAt ? new Date(updatedAt) : new Date(createdAt || 0),
  };
}

function taskToRow(task: Task): (string | number)[] {
  return [
    task.id,
    task.who,
    task.what,
    task.state,
    task.memo,
    task.createdAt.toISOString(),
    task.updatedAt.toISOString(),
  ];
}

/**
 * タスク一覧を取得する。「Tasks」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 * 未完了（done以外）を登録が古い順、完了済み（done）を最終更新（＝完了操作）が新しい順に並べ、
 * 完了済みを一覧の下部にまとめて表示できるようにする。
 */
export async function listTasks(): Promise<Task[]> {
  const rows = await getRange(DATA_RANGE);
  const tasks = rows.filter((row) => row.some((cell) => cell)).map(rowToTask);
  const notDone = tasks
    .filter((task) => task.state !== 'done')
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const done = tasks
    .filter((task) => task.state === 'done')
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return [...notDone, ...done];
}

export async function findTaskById(id: string): Promise<Task | undefined> {
  const tasks = await listTasks();
  return tasks.find((task) => task.id === id);
}

/**
 * タスクを新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createTask(input: TaskInput): Promise<Task> {
  const now = new Date();
  const task: Task = { id: crypto.randomUUID(), createdAt: now, updatedAt: now, ...input };
  await appendRow(DATA_RANGE, taskToRow(task));
  return task;
}

/**
 * タスクを更新する。createdAt は維持し、updatedAtを現在時刻に更新した上でそれ以外の項目を書き換える。
 * id が見つからない場合はエラーを投げる。
 */
export async function updateTask(id: string, input: TaskInput): Promise<Task> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定されたタスクが見つかりません。');
  }
  const existing = rowToTask(rows[rowIndex]);
  const updated: Task = { ...existing, ...input, updatedAt: new Date() };
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:G${rowNumber}`, [
    taskToRow(updated),
  ]);
  return updated;
}

/**
 * タスクを削除する。id が見つからない場合はエラーを投げる。
 */
export async function deleteTask(id: string): Promise<void> {
  const tasks = await listTasks();
  const remaining = tasks.filter((task) => task.id !== id);
  if (remaining.length === tasks.length) {
    throw new Error('指定されたタスクが見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    const lastRow = remaining.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:G${lastRow}`,
      remaining.map((task) => taskToRow(task)),
    );
  }
}
