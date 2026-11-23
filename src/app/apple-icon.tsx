import { renderAppIcon } from '@/lib/app-icon';

// iPhoneの「ホーム画面に追加」用（iOSはSVGやマニフェストのアイコンを使わないため別に用意する）
export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  return renderAppIcon(size.width);
}
