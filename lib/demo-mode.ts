/**
 * デモ環境かどうか（ポートフォリオ公開用。DEMO_MODE=true のときだけ有効）。
 *
 * デモ環境では:
 * - データはGoogleスプレッドシートではなく、メモリ上の架空データを使う（lib/data/demo/）。閲覧専用で、保存はできない
 * - ログインはGoogleではなく「管理者として見る」「サポートメンバーとして見る」の2ボタン（auth.ts）
 * - 画像のアップロード（Googleドライブ）は使えない（lib/data/drive-client.ts）
 */
export const demoMode = process.env.DEMO_MODE === 'true';
