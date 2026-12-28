import type { LambId } from '../../services/yearLambs';

// The six Year of the Goat lambs, in the colours real sheep have, each in its own painted medallion.
export const LAMB_ART: Record<LambId, number> = {
  white: require('@/assets/goat-year/white.webp'), black: require('@/assets/goat-year/black.webp'), blackface: require('@/assets/goat-year/blackface.webp'),
  grey: require('@/assets/goat-year/grey.webp'), brown: require('@/assets/goat-year/brown.webp'), spotted: require('@/assets/goat-year/spotted.webp'),
};
export const LAMB_NAMES: Record<'en' | 'zh-Hans', Record<LambId, string>> = {
  en: { white: 'White lamb', black: 'Black lamb', blackface: 'Black-faced lamb', grey: 'Grey lamb', brown: 'Brown lamb', spotted: 'Spotted lamb' },
  'zh-Hans': { white: '小白羊', black: '小黑羊', blackface: '黑脸小羊', grey: '小灰羊', brown: '小棕羊', spotted: '小花羊' },
};
/** The avatar a lamb is as well (lib/year-lambs.js lambAvatar). */
export const lambAvatar = (id: LambId) => `lamb-${id}`;
