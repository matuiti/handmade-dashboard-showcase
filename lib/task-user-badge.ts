/**
 * TASKSの担当者表示で使う「ユーザーごとに必ず色が異なるラベル」用の配色。
 *
 * ステータスバッジ（gray/blue/amber/rose/emerald。tasks/page.tsx・TasksSectionの
 * STATE_BADGE_CLASS参照）と紛らわしくならないよう、それらの色相は避けている。
 * 色の割り当ては`src/app/api/tasks/route.ts`側で、Usersシートをメールアドレス順に
 * 並べた配列上の位置（colorIndex）として決定する。Usersシートに存在しない
 * メールアドレスの場合のみ、このファイルの`hashStringToIndex`でフォールバックする。
 */
// bg-*-50は白いカード背景（bg-white）に対してほぼ差が出ない（L≈0.97でwhiteのL=1に近すぎる）
// ため、背景色として視認できるよう-100を使う（decisions/12等、既存のbg-*-50バッジより一段濃い）。
export const TASK_USER_BADGE_COLORS = [
  'bg-purple-100 text-purple-700',
  'bg-teal-100 text-teal-700',
  'bg-orange-100 text-orange-700',
  'bg-pink-100 text-pink-700',
  'bg-indigo-100 text-indigo-700',
  'bg-cyan-100 text-cyan-700',
  'bg-fuchsia-100 text-fuchsia-700',
  'bg-lime-100 text-lime-700',
] as const;

export function taskUserBadgeClass(colorIndex: number): string {
  const count = TASK_USER_BADGE_COLORS.length;
  const idx = ((colorIndex % count) + count) % count;
  return TASK_USER_BADGE_COLORS[idx];
}

/** Usersシートに存在しないメールアドレス向けのフォールバック用ハッシュ。 */
export function hashStringToIndex(value: string, modulus: number): number {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash % modulus;
}
