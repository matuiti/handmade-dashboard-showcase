/**
 * ユーザーマスタ（認証・認可の鍵）のデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Userデータにアクセスする（sheets-client を直接叩かない）。
 *
 * スプレッドシート「Users」シートの列構成（1行目はヘッダー行）:
 * A:email  B:name  C:role
 *
 * 当初は一覧・検索のみで、登録・変更は管理者がスプレッドシート上で直接編集する
 * 運用だった（decisions/08）が、本番運用後は管理者にスプレッドシートを直接触らせ
 * たくないという要望（decisions/14）を受け、登録・更新・削除もGUI（`/users`）から
 * 行えるようにした（decisions/16）。
 */
import { getRange, appendRow, clearRange, setRange } from './sheets-client';

const SHEET_NAME = 'Users';
const DATA_RANGE = `${SHEET_NAME}!A2:C`;

export type User = {
  email: string;
  name: string;
  role: 'admin' | 'member';
};

/** 新規登録時にフォームから受け取る入力値。 */
export type UserCreateInput = {
  email: string;
  name: string;
  role: 'admin' | 'member';
};

/** 更新時にフォームから受け取る入力値。email は識別子のため変更不可。 */
export type UserUpdateInput = {
  name: string;
  role: 'admin' | 'member';
};

function rowToUser(row: string[]): User {
  const [email, name, role] = row;

  return {
    email: email ?? '',
    name: name ?? '',
    role: role === 'admin' ? 'admin' : 'member',
  };
}

function userToRow(user: User): (string | number)[] {
  return [user.email, user.name, user.role];
}

async function rewriteAllUsers(users: User[]): Promise<void> {
  await clearRange(DATA_RANGE);
  if (users.length > 0) {
    const lastRow = users.length + 1; // 1行目はヘッダーのため+1
    await setRange(`${SHEET_NAME}!A2:C${lastRow}`, users.map(userToRow));
  }
}

/**
 * ユーザー一覧を取得する。「Users」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 */
export async function listUsers(): Promise<User[]> {
  const rows = await getRange(DATA_RANGE);
  return rows.filter((row) => row.some((cell) => cell)).map(rowToUser);
}

/**
 * メールアドレスからユーザーを検索する（大文字小文字は無視）。見つからなければundefined。
 */
export async function findUserByEmail(email: string): Promise<User | undefined> {
  const users = await listUsers();
  const target = email.toLowerCase();
  return users.find((user) => user.email.toLowerCase() === target);
}

/**
 * ユーザーを新規登録する。同じメールアドレスが既に存在する場合はエラーを投げる。
 */
export async function createUser(input: UserCreateInput): Promise<User> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new Error('このメールアドレスは既に登録されています。');
  }
  const user: User = { email: input.email, name: input.name, role: input.role };
  await appendRow(DATA_RANGE, userToRow(user));
  return user;
}

/**
 * ユーザーの名前・役割を更新する（emailは変更不可）。見つからない場合はエラーを投げる。
 * 洗い替え方式（clearRange→setRange）で更新する。他マスタの削除処理と同じ方式。
 */
export async function updateUser(
  email: string,
  input: UserUpdateInput,
): Promise<User> {
  const users = await listUsers();
  const target = email.toLowerCase();
  const index = users.findIndex((user) => user.email.toLowerCase() === target);
  if (index === -1) {
    throw new Error('指定されたユーザーが見つかりません。');
  }
  const updated: User = { email: users[index].email, name: input.name, role: input.role };
  const nextUsers = users.map((user, i) => (i === index ? updated : user));
  await rewriteAllUsers(nextUsers);
  return updated;
}

/**
 * ユーザーを削除する。見つからない場合はエラーを投げる。
 */
export async function deleteUser(email: string): Promise<void> {
  const users = await listUsers();
  const target = email.toLowerCase();
  const remaining = users.filter((user) => user.email.toLowerCase() !== target);
  if (remaining.length === users.length) {
    throw new Error('指定されたユーザーが見つかりません。');
  }
  await rewriteAllUsers(remaining);
}
