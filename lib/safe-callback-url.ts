/**
 * URLクエリのcallbackUrlを、同じサイト内のパスに限って採用する（オープンリダイレクト対策）。
 * 「/」始まりのみ許可し、「//evil.com」「/\evil.com」のようにブラウザが外部ドメインとして
 * 解釈する形は弾いて「/」に倒す。
 *
 * ログイン画面（src/app/login/page.tsx）から使う。auth.ts（next-auth）に依存しない
 * 独立したファイルに置き、単体テストできるようにしている。
 */
export function toSafeCallbackUrl(url: string | undefined): string {
  if (!url || !url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) {
    return '/';
  }
  return url;
}
