/**
 * アイデア（Idea）のデータアクセス層。
 *
 * 設計方針（decisions/03-why-not-separate-api-yet.md 参照）:
 * - UIコンポーネントやAPIルートは、このファイルの関数を経由してのみ
 *   Ideaデータにアクセスする（sheets-client を直接叩かない）。
 *
 * 仕様は decisions/36-tasks-and-idea-design-line-group-aware.md 参照。
 *
 * スプレッドシート「Ideas」シートの列構成（1行目はヘッダー行）:
 * A:id  B:who  C:idea  D:createdAt
 */
import { getRange, appendRow, setRange, clearRange } from './sheets-client';

const SHEET_NAME = 'Ideas';
const DATA_RANGE = `${SHEET_NAME}!A2:D`;

export type Idea = {
  id: string;
  who: string; // 登録者のUser.email。ログイン中ユーザーから自動セット
  idea: string;
  createdAt: Date;
};

/** 新規登録時にフォームから受け取る入力値。id・createdAt はサーバー側で採番する。 */
export type IdeaInput = {
  who: string;
  idea: string;
};

function rowToIdea(row: string[]): Idea {
  const [id, who, idea, createdAt] = row;
  return {
    id: id ?? '',
    who: who ?? '',
    idea: idea ?? '',
    createdAt: createdAt ? new Date(createdAt) : new Date(0),
  };
}

function ideaToRow(idea: Idea): (string | number)[] {
  return [idea.id, idea.who, idea.idea, idea.createdAt.toISOString()];
}

/**
 * アイデア一覧を取得する。「Ideas」シートが未作成、またはヘッダーしかない場合は空配列を返す。
 * 新しい順（登録が新しいものが先頭）に並べる。
 */
export async function listIdeas(): Promise<Idea[]> {
  const rows = await getRange(DATA_RANGE);
  const ideas = rows.filter((row) => row.some((cell) => cell)).map(rowToIdea);
  return ideas.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function findIdeaById(id: string): Promise<Idea | undefined> {
  const ideas = await listIdeas();
  return ideas.find((idea) => idea.id === id);
}

/**
 * アイデアを新規登録する。id は crypto.randomUUID() で採番し、スプレッドシートに追記する。
 */
export async function createIdea(input: IdeaInput): Promise<Idea> {
  const idea: Idea = { id: crypto.randomUUID(), createdAt: new Date(), ...input };
  await appendRow(DATA_RANGE, ideaToRow(idea));
  return idea;
}

/**
 * アイデアを更新する。who・createdAt は維持し、本文のみ書き換える。
 * id が見つからない場合はエラーを投げる。
 */
export async function updateIdea(id: string, ideaText: string): Promise<Idea> {
  const rows = await getRange(DATA_RANGE);
  const rowIndex = rows.findIndex((row) => row[0] === id);
  if (rowIndex === -1) {
    throw new Error('指定されたアイデアが見つかりません。');
  }
  const existing = rowToIdea(rows[rowIndex]);
  const updated: Idea = { ...existing, idea: ideaText };
  const rowNumber = rowIndex + 2; // 1行目はヘッダーのため+2
  await setRange(`${SHEET_NAME}!A${rowNumber}:D${rowNumber}`, [
    ideaToRow(updated),
  ]);
  return updated;
}

/**
 * アイデアを削除する。id が見つからない場合はエラーを投げる。
 */
export async function deleteIdea(id: string): Promise<void> {
  const ideas = await listIdeas();
  const remaining = ideas.filter((idea) => idea.id !== id);
  if (remaining.length === ideas.length) {
    throw new Error('指定されたアイデアが見つかりません。');
  }

  await clearRange(DATA_RANGE);
  if (remaining.length > 0) {
    // 洗い替え後は登録順（古い順）で書き戻し、読み出し側（listIdeas）で新しい順に並べ替える
    const toWrite = [...remaining].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );
    const lastRow = toWrite.length + 1; // 1行目はヘッダーのため+1
    await setRange(
      `${SHEET_NAME}!A2:D${lastRow}`,
      toWrite.map((idea) => ideaToRow(idea)),
    );
  }
}
