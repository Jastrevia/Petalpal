import type { HolidayId, HolidayPiece, MailDelivery } from './mailLetters';

// The holidays' stamps and the dogs' holiday pieces (lib/mail-letters.js gives them in holiday
// letters). Stamps painted in the keepsake style (2026-12-16); the pieces are the dogs' holiday
// outfits: `wearable` once its dressed animations are painted (lib/garden-pets.js HOLIDAY_WEAR), else
// kept in the Holiday album until then.
export const HOLIDAYS: readonly HolidayId[] = ['new-year', 'valentines', 'spring-festival', 'lantern', 'dragon-boat', 'qixi', 'mid-autumn', 'christmas'];

export const STAMP_ART: Readonly<Record<HolidayId, number>> = {
  'new-year': require('@/assets/mailbox/stamps/new-year.webp'),
  valentines: require('@/assets/mailbox/stamps/valentines.webp'),
  'spring-festival': require('@/assets/mailbox/stamps/spring-festival.webp'),
  lantern: require('@/assets/mailbox/stamps/lantern.webp'),
  'dragon-boat': require('@/assets/mailbox/stamps/dragon-boat.webp'),
  qixi: require('@/assets/mailbox/stamps/qixi.webp'),
  'mid-autumn': require('@/assets/mailbox/stamps/mid-autumn.webp'),
  christmas: require('@/assets/mailbox/stamps/christmas.webp'),
};

export const HOLIDAY_NAMES: Readonly<Record<'en' | 'zh-Hans', Record<HolidayId, string>>> = {
  en: { 'new-year': 'New Year', valentines: "Valentine's Day", 'spring-festival': 'Spring Festival', lantern: 'Lantern Festival',
    'dragon-boat': 'Dragon Boat', qixi: 'Qixi', 'mid-autumn': 'Mid-Autumn', christmas: 'Christmas' },
  'zh-Hans': { 'new-year': '新年', valentines: '情人节', 'spring-festival': '春节', lantern: '元宵节',
    'dragon-boat': '端午', qixi: '七夕', 'mid-autumn': '中秋', christmas: '圣诞' },
};

type PieceInfo = HolidayPiece & { holiday: HolidayId; art: number; wearable?: true; name: { en: string; 'zh-Hans': string } };
// In calendar order, each holiday's piece for the golden puppy then the Maltese. The two always match.
// (The mooncake clips differ in colour: blue on silver for the puppy, pink on gold for the Maltese.)
export const HOLIDAY_PIECES: readonly PieceInfo[] = [
  { holiday: 'valentines', petId: 'puppy', id: 'rose-garland', wearable: true, art: require('@/assets/mailbox/holiday-outfits/rose-garland.webp'),
    name: { en: 'Rose Garland', 'zh-Hans': '玫瑰花环' } },
  { holiday: 'valentines', petId: 'maltese', id: 'rose-garland', wearable: true, art: require('@/assets/mailbox/holiday-outfits/rose-garland.webp'),
    name: { en: 'Rose Garland', 'zh-Hans': '玫瑰花环' } },
  { holiday: 'spring-festival', petId: 'puppy', id: 'spring-cape', wearable: true, art: require('@/assets/mailbox/holiday-outfits/spring-cape.webp'),
    name: { en: 'Brocade Cape', 'zh-Hans': '大红锦披风' } },
  { holiday: 'spring-festival', petId: 'maltese', id: 'spring-cape', wearable: true, art: require('@/assets/mailbox/holiday-outfits/spring-cape.webp'),
    name: { en: 'Brocade Cape', 'zh-Hans': '大红锦披风' } },
  { holiday: 'mid-autumn', petId: 'puppy', id: 'mooncake-clip', wearable: true, art: require('@/assets/mailbox/holiday-outfits/puppy-mooncake-clip.webp'),
    name: { en: 'Mooncake Clip', 'zh-Hans': '月饼发夹' } },
  { holiday: 'mid-autumn', petId: 'maltese', id: 'mooncake-clip', wearable: true, art: require('@/assets/mailbox/holiday-outfits/maltese-mooncake-clip.webp'),
    name: { en: 'Mooncake Clip', 'zh-Hans': '月饼发夹' } },
  // (The puppy's keeps the id its first letters went out with; it was redrawn as the star to match the bell.)
  { holiday: 'christmas', petId: 'puppy', id: 'holly-wreath', wearable: true, art: require('@/assets/mailbox/holiday-outfits/puppy-christmas-star.webp'),
    name: { en: 'Christmas Star', 'zh-Hans': '圣诞星星' } },
  { holiday: 'christmas', petId: 'maltese', id: 'christmas-bell', wearable: true, art: require('@/assets/mailbox/holiday-outfits/maltese-christmas-bell.webp'),
    name: { en: 'Christmas Bell', 'zh-Hans': '圣诞铃铛' } },
];
export const holidayPiece = (piece: HolidayPiece) => HOLIDAY_PIECES.find(item => item.petId === piece.petId && item.id === piece.id) ?? null;

// The holiday dates, the same as lib/holidays.js (the lunar festivals listed year by year, 2026–2035).
const FIXED: Partial<Record<HolidayId, string>> = { 'new-year': '01-01', valentines: '02-14', christmas: '12-25' };
const LUNAR: Partial<Record<HolidayId, readonly string[]>> = {
  'spring-festival': ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23', '2032-02-11', '2033-01-31', '2034-02-19', '2035-02-08'],
  lantern: ['2026-03-03', '2027-02-20', '2028-02-09', '2029-02-27', '2030-02-17', '2031-02-06', '2032-02-25', '2033-02-14', '2034-03-05', '2035-02-22'],
  'dragon-boat': ['2026-06-19', '2027-06-09', '2028-05-28', '2029-06-16', '2030-06-05', '2031-06-24', '2032-06-12', '2033-06-01', '2034-06-20', '2035-06-10'],
  qixi: ['2026-08-19', '2027-08-08', '2028-08-26', '2029-08-16', '2030-08-05', '2031-08-24', '2032-08-12', '2033-08-01', '2034-08-20', '2035-08-10'],
  'mid-autumn': ['2026-09-25', '2027-09-15', '2028-10-03', '2029-09-22', '2030-09-12', '2031-10-01', '2032-09-19', '2033-09-08', '2034-09-27', '2035-09-16'],
};
// The next date (YYYY-MM-DD) on or after `today` that the holiday falls on, or null past the table.
export function nextHolidayDate(holiday: HolidayId, today: string): string | null {
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const date = FIXED[holiday] ? `${y}-${FIXED[holiday]}` : LUNAR[holiday]?.find(item => item.startsWith(`${y}-`));
    if (date && date >= today) return date;
  }
  return null;
}

// What the owner's claimed holiday letters gave: each stamp with the years it came, and the pieces.
export function holidayCollection(deliveries: readonly MailDelivery[]) {
  const stamps = new Map<HolidayId, number[]>(), pieces = new Set<string>();
  for (const delivery of deliveries) {
    if (!delivery.claimed || !delivery.granted) continue;
    const stamp = delivery.granted.stamp;
    if (stamp) stamps.set(stamp, [...(stamps.get(stamp) ?? []), delivery.year ?? Number(delivery.localDate.slice(0, 4))].sort());
    for (const piece of delivery.granted.pieces ?? []) pieces.add(`${piece.petId}:${piece.id}`);
  }
  return { stamps, pieces };
}
