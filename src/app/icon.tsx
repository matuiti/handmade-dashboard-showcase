import { renderAppIcon } from '@/lib/app-icon';

// ブラウザのタブ用（32px）と、マニフェスト（manifest.ts）から参照するホーム画面用（192・512px）。
// URLは /icon/<id> になる
const SIZES = [32, 192, 512];

export function generateImageMetadata() {
  return SIZES.map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: 'image/png',
  }));
}

export default async function Icon({
  id,
}: {
  id: Promise<string> | string;
}) {
  return renderAppIcon(Number(await id));
}
