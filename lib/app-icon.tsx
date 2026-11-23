import { ImageResponse } from 'next/og';

/**
 * ホーム画面・タブ用のアイコン画像（仮デザイン。docs/decisions/48）。
 * パステル水色の背景に白いカードを置き、チェックリスト（済み＝ピンクの丸にチェック、
 * 未済み＝中が空いたグレーの丸）と灰色の線を3段並べる。
 * 在庫チェックアプリ（ピンク背景＋お店カード＋色の粒）とひと目で見分けられるよう、背景色と絵柄を変えている。
 * 正式な画像素材が届いたら、この関数の中身（またはファイル規約の画像）を差し替える。
 *
 * 絵柄はAndroidのマスカブルアイコンの安全領域（中央80%の円）に収まるよう、中央寄せにしている。
 */
export function renderAppIcon(size: number) {
  const u = size / 100;
  const rows = [
    { done: true, bar: 20 },
    { done: true, bar: 15 },
    { done: false, bar: 18 },
  ];

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#cfe8ff',
        }}
      >
        <div
          style={{
            width: 56 * u,
            height: 56 * u,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 7 * u,
            padding: `0 ${8 * u}px`,
            background: '#ffffff',
            borderRadius: 12 * u,
            border: `${2.5 * u}px solid #7fb6ea`,
          }}
        >
          {rows.map((row, i) => (
            <div
              key={i}
              style={{ display: 'flex', alignItems: 'center', gap: 4 * u }}
            >
              <div
                style={{
                  width: 10 * u,
                  height: 10 * u,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 9999,
                  background: row.done ? '#ff8fa3' : '#ffffff',
                  border: row.done ? 'none' : `${2.5 * u}px solid #dad1cc`,
                }}
              >
                {row.done && (
                  <svg width={7 * u} height={7 * u} viewBox='0 0 24 24'>
                    <path
                      d='M4 12.5l5 5L20 6.5'
                      fill='none'
                      stroke='#ffffff'
                      strokeWidth={4}
                      strokeLinecap='round'
                      strokeLinejoin='round'
                    />
                  </svg>
                )}
              </div>
              <div
                style={{
                  width: row.bar * u,
                  height: 4 * u,
                  borderRadius: 9999,
                  background: row.done ? '#ebe4e0' : '#dad1cc',
                }}
              />
            </div>
          ))}
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
