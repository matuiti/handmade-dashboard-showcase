/**
 * デモ環境の初期データ（すべて架空）。memory-sheets.ts が最初に読まれたときに読み込む。
 *
 * 実在の店舗・人物・売上とは関係のない、説明用に作った値だけを入れる。
 * 日付はすべて「今日」からの相対で作るので、いつ開いても
 * 「直近1年の売上があり、近いうちにイベントがある」状態に見える。
 * 列の並びは各リポジトリ（lib/data/*-repository.ts）の先頭コメントと同じ。
 */

const DEMO_ADMIN_EMAIL = 'demo-admin@example.com';
const DEMO_MEMBER_EMAIL = 'demo-member@example.com';
const DEMO_DESIGNER_EMAIL = 'demo-designer@example.com';

export const DEMO_USERS = {
  admin: { email: DEMO_ADMIN_EMAIL, name: '作家（デモ）' },
  member: { email: DEMO_MEMBER_EMAIL, name: 'サポートメンバー（デモ）' },
} as const;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 今月から offset か月ずらした "YYYY-MM" */
function monthOf(offset: number, now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** 今日から offset 日ずらした "YYYY-MM-DD" */
function dayOf(offset: number, now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 今日から offset 日ずらした日時のISO文字列 */
function isoOf(offset: number, now: Date): string {
  return new Date(now.getTime() + offset * 24 * 60 * 60 * 1000).toISOString();
}

/** 月ごとの売上に季節感のある揺れを付ける（乱数は使わず、毎回同じ値になるようにする） */
function wave(base: number, monthOffset: number, phase: number): number {
  const factor = 1 + 0.25 * Math.sin((monthOffset + phase) * 0.9) + 0.1 * Math.cos(monthOffset * 2.3);
  return Math.round((base * factor) / 100) * 100;
}

const SHOP_IDS = {
  a: 'demo-shop-a',
  b: 'demo-shop-b',
  c: 'demo-shop-c',
  d: 'demo-shop-d',
  e: 'demo-shop-e',
};

function shopsSheet(now: Date): string[][] {
  const header = [
    'id', 'shopName', 'commissionRate', 'membershipFee', 'closingDay', 'tel', 'address',
    'contractStartedAt', 'managerName', 'managerTel', 'managerMemo', 'memo', 'depositCycle',
    'contractEndedAt', 'lastVisitedAt', 'salesMergedIntoShopId',
  ];
  const rows = [
    [SHOP_IDS.a, '店舗A', '30', '0', '月末', '000-0000-0001', '（架空の住所）', dayOf(-760, now), '担当者A', '000-0000-1001', '補充の連絡はメールで', '駅前の雑貨店。ステッカーとシールがよく動く。季節ものは1か月前に納品', '翌月末', '', dayOf(-12, now), ''],
    [SHOP_IDS.b, '店舗B', '30', '0', '月末', '000-0000-0002', '（架空の住所）', dayOf(-400, now), '担当者A', '000-0000-1001', '店舗Aと同じ担当者', '店舗Aの2号店。精算書が店舗Aとまとめて届くため、金額は店舗Aに入力する', '翌月末', '', dayOf(-40, now), SHOP_IDS.a],
    [SHOP_IDS.c, '店舗C', '35', '3000', '20日', '000-0000-0003', '（架空の住所）', dayOf(-620, now), '担当者C', '', '', '観光地のギャラリー。観光シーズンに売上が伸びる。アクリルスタンドが人気', '翌月15日', '', dayOf(-25, now), ''],
    [SHOP_IDS.d, '店舗D', '25', '0', '月末', '000-0000-0004', '（架空の住所）', dayOf(-500, now), '担当者D', '', '', '期間限定の委託。閉店にともない取引終了', '翌月末', dayOf(-120, now), dayOf(-130, now), ''],
    [SHOP_IDS.e, '店舗E', '20', '0', '月末', '000-0000-0005', '（架空の住所）', dayOf(-95, now), '担当者E', '000-0000-1005', '平日の午後が話しやすい', 'ブックカフェ。最近取引を始めた店舗。カードとしおりを中心に置いている', '翌々月10日', '', dayOf(-6, now), ''],
  ];
  return [header, ...rows];
}

function salesSheet(now: Date): string[][] {
  const header = ['id', 'shopId', 'targetMonth', 'quantity', 'totalSales', 'otherExpenses', 'memo', 'createdAt'];
  const rows: string[][] = [];
  const push = (shopId: string, offset: number, totalSales: number, quantity: number, otherExpenses: number, memo: string) => {
    const targetMonth = monthOf(offset, now);
    rows.push([`demo-sale-${shopId}-${targetMonth}`, shopId, targetMonth, String(quantity), String(totalSales), String(otherExpenses), memo, isoOf(offset * 30 + 35, now)]);
  };

  // 先月までの12か月分（今月分は締め後に入力する運用なのでまだ無い）
  for (let offset = -12; offset <= -1; offset++) {
    const a = wave(42000, offset, 0);
    push(SHOP_IDS.a, offset, a, Math.round(a / 650), offset % 3 === 0 ? 800 : 0, offset % 3 === 0 ? 'バーコードシール代を含む' : '');
    // 店舗Bは金額を店舗Aにまとめるため、個数とメモだけを持つ
    push(SHOP_IDS.b, offset, 0, Math.round(wave(9000, offset, 1) / 650), 0, '金額は店舗Aの精算書にまとめて記載');
    const c = wave(26000, offset, 2.5);
    push(SHOP_IDS.c, offset, c, Math.round(c / 900), 0, '');
    if (offset <= -5) {
      const d = wave(12000, offset, 4);
      push(SHOP_IDS.d, offset, d, Math.round(d / 700), 0, '');
    }
    if (offset >= -3) {
      const e = wave(9000, offset, 1.5) + (offset + 4) * 2000;
      push(SHOP_IDS.e, offset, e, Math.round(e / 500), 0, offset === -3 ? '取引開始月' : '');
    }
  }
  return [header, ...rows];
}

const GENRES = [
  { id: 'demo-genre-sticker', name: 'ステッカー', image: 'sticker' },
  { id: 'demo-genre-seal', name: 'シール', image: 'seal' },
  { id: 'demo-genre-acrylic', name: 'アクリルスタンド', image: 'acrylic_stand' },
  { id: 'demo-genre-keyholder', name: 'キーホルダー', image: 'keyholder' },
  { id: 'demo-genre-card', name: 'カード', image: 'card' },
  { id: 'demo-genre-magnet', name: 'マグネット', image: 'magnet' },
];

function genresSheet(): string[][] {
  return [
    ['id', 'name', 'imageUrl'],
    ...GENRES.map((g) => [g.id, g.name, `/demo/genres/${g.image}.png`]),
  ];
}

function itemsSheet(): string[][] {
  const header = ['id', 'name', 'price', 'memo', 'thumbnailUrl', 'genreId'];
  const rows = [
    ['demo-item-1', 'ねこのダイカットステッカー', '400', '耐水タイプ', '/test-thumbnails/sticker_s.png', 'demo-genre-sticker'],
    ['demo-item-2', '季節のステッカー（春）', '400', '2月から店頭に出す', '', 'demo-genre-sticker'],
    ['demo-item-3', 'フレークシール 小鳥', '500', '20枚入り', '', 'demo-genre-seal'],
    ['demo-item-4', 'うさぎのアクリルスタンド', '1500', '台座は透明', '/test-thumbnails/acrylic_stand.png', 'demo-genre-acrylic'],
    ['demo-item-5', 'しろくまのアクリルスタンド', '1500', '', '', 'demo-genre-acrylic'],
    ['demo-item-6', 'アクリルキーホルダー 星', '900', 'ボールチェーン付き', '/test-thumbnails/acrylic_keyholder.png', 'demo-genre-keyholder'],
    ['demo-item-7', 'ポストカード 3枚セット', '450', '', '', 'demo-genre-card'],
    ['demo-item-8', 'しおりカード', '300', '店舗Eで人気', '', 'demo-genre-card'],
    ['demo-item-9', '冷蔵庫マグネット ことり', '700', '', '', 'demo-genre-magnet'],
    ['demo-item-10', '缶バッジ 44mm', '350', 'ジャンル未設定の例', '/test-thumbnails/can_badge.png', ''],
    ['demo-item-11', 'クリアファイル A5', '400', 'ジャンル未設定の例', '/test-thumbnails/clear_file.png', ''],
  ];
  return [header, ...rows];
}

function suppliersSheet(): string[][] {
  return [
    ['id', 'name', 'url', 'memo'],
    ['demo-supplier-1', '印刷所X（ステッカー・シール）', 'https://example.com/', '入稿から1週間ほど。100枚から割安'],
    ['demo-supplier-2', 'アクリル工房Y', 'https://example.com/', 'アクスタ・キーホルダー。繁忙期は納期が延びる'],
    ['demo-supplier-3', '梱包資材ショップZ', 'https://example.com/', 'OPP袋・台紙'],
  ];
}

function purchaseMemosSheet(now: Date): string[][] {
  return [
    ['id', 'note', 'createdAt'],
    ['demo-memo-1', '100円ショップで値札シールとマスキングテープ', dayOf(-20, now)],
    ['demo-memo-2', '画材店でカード用の厚紙（A4・50枚）', dayOf(-9, now)],
    ['demo-memo-3', 'イベント用のテーブルクロスと小さめの什器', dayOf(-3, now)],
  ];
}

function eventsSheet(now: Date): string[][] {
  const header = [
    'id', 'name', 'startDate', 'endDate', 'where', 'venueContact', 'personInCharge',
    'personContact', 'memo', 'createdAt', 'salesAmount', 'salesQuantity', 'salesExpenses',
  ];
  const rows = [
    ['demo-event-1', '手づくり市（春）', dayOf(-150, now), dayOf(-149, now), '（架空の公園）', 'info@example.com', '主催者A', '', '2日間出展。初日の午前が一番売れた。値札を大きくしたら声をかけられやすくなった', isoOf(-200, now), '68000', '92', '6000'],
    ['demo-event-2', '雑貨マルシェ', dayOf(-45, now), dayOf(-45, now), '（架空のホール）', 'info@example.com', '主催者B', '', '雨で客足が少なめ。次回は屋内ブースを希望する', isoOf(-90, now), '31000', '47', '4000'],
    ['demo-event-3', 'クリエイターズマーケット', dayOf(18, now), dayOf(19, now), '（架空の展示場）', 'info@example.com', '主催者C', '000-0000-2003', '搬入は前日の夕方。新作のアクリルスタンドをここで初めて出す', isoOf(-30, now), '', '', ''],
    ['demo-event-4', '冬の手しごと展', dayOf(70, now), dayOf(72, now), '（架空のギャラリー）', 'info@example.com', '主催者D', '', '委託販売のみ。在廊は最終日だけ', isoOf(-5, now), '', '', ''],
  ];
  return [header, ...rows];
}

function usersSheet(): string[][] {
  return [
    ['email', 'name', 'role'],
    [DEMO_ADMIN_EMAIL, DEMO_USERS.admin.name, 'admin'],
    [DEMO_MEMBER_EMAIL, DEMO_USERS.member.name, 'member'],
    [DEMO_DESIGNER_EMAIL, 'デザイン担当（デモ）', 'member'],
  ];
}

function tasksSheet(now: Date): string[][] {
  return [
    ['id', 'who', 'what', 'state', 'memo', 'createdAt', 'updatedAt'],
    ['demo-task-1', DEMO_ADMIN_EMAIL, 'クリエイターズマーケットの値札づくり', 'doing', '新作3種ぶん。価格は前回と同じ', isoOf(-10, now), isoOf(-2, now)],
    ['demo-task-2', DEMO_DESIGNER_EMAIL, '春のステッカーのデザイン案', 'confirmation_waiting', '3案を共有済み。作家さんの確認待ち', isoOf(-14, now), isoOf(-1, now)],
    ['demo-task-3', DEMO_MEMBER_EMAIL, '店舗Eへの追加納品の日程調整', 'ready', '', isoOf(-4, now), isoOf(-4, now)],
    ['demo-task-4', DEMO_ADMIN_EMAIL, '年末の帳簿整理', 'pause', 'イベントが終わってから再開する', isoOf(-30, now), isoOf(-20, now)],
    ['demo-task-5', DEMO_MEMBER_EMAIL, '雑貨マルシェの売上入力', 'done', '', isoOf(-44, now), isoOf(-40, now)],
  ];
}

function ideasSheet(now: Date): string[][] {
  return [
    ['id', 'who', 'idea', 'createdAt'],
    ['demo-idea-1', DEMO_ADMIN_EMAIL, '季節ごとに1種類だけ限定ステッカーを出してみる', isoOf(-3, now)],
    ['demo-idea-2', DEMO_DESIGNER_EMAIL, 'ポストカードを3枚セットから選べる形にする', isoOf(-12, now)],
    ['demo-idea-3', DEMO_MEMBER_EMAIL, 'イベントのブースに小さな看板を置く', isoOf(-26, now)],
  ];
}

/** シート名 → 2次元配列（1行目はヘッダー）。呼ぶたびに新しい配列を作る */
export function createSeedSheets(now: Date = new Date()): Map<string, string[][]> {
  return new Map<string, string[][]>([
    ['Shops', shopsSheet(now)],
    ['Sales', salesSheet(now)],
    ['Genres', genresSheet()],
    ['Items', itemsSheet()],
    ['Suppliers', suppliersSheet()],
    ['PurchaseMemos', purchaseMemosSheet(now)],
    ['Events', eventsSheet(now)],
    ['EventImages', [['id', 'eventId', 'url', 'memo', 'createdAt']]],
    ['Users', usersSheet()],
    ['Tasks', tasksSheet(now)],
    ['Ideas', ideasSheet(now)],
  ]);
}
