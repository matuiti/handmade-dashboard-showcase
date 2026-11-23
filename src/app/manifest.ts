import type { MetadataRoute } from 'next';

// スマホの「ホーム画面に追加」用（docs/decisions/48）。
// displayは'browser'：ホーム画面から開いても普段のブラウザで開く。アプリ風の独立画面（standalone）にすると、
// iPhoneでGoogleログインの戻り先やログイン状態がブラウザと分かれてしまうため
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '作業管理ダッシュボード',
    short_name: 'ダッシュボード',
    description: 'ハンドメイド作家向け：タスク・イベント・売上・商品などをまとめて管理するダッシュボード',
    start_url: '/',
    display: 'browser',
    background_color: '#cfe8ff',
    theme_color: '#cfe8ff',
    icons: [
      { src: '/icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icon/512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
