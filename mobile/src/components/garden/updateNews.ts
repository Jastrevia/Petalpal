import type { BondLocale } from '../bond/bondCopy';

// What the Garden's update card says, by the id of the letter that brings the same news
// (lib/mail-letters.js UPDATE_LETTERS, mailLetters.ts). The card shows only when that letter is here
// and unread, so adding the next version is: a letter on the server, its words, and an entry here.
export type UpdateNews = { version: string; items: { art: number; text: Record<BondLocale, string> }[]; gifts: Record<BondLocale, string> };

export const UPDATE_NEWS: Record<string, UpdateNews> = {
  'mail-update-1-0-2': {
    version: '1.0.2',
    items: [
      { art: require('@/assets/mailbox/holiday-outfits/puppy-christmas-star.webp'), text: { en: 'Holiday outfits for the dogs, and a holiday album in your Collection', 'zh-Hans': '狗狗有节日新衣了，收藏里多了一本节日纪念册' } },
      { art: require('@/assets/mailbox/stamps/christmas.webp'), text: { en: 'Letters in your Garden can bring small gifts', 'zh-Hans': '花园里的来信，现在会带上小礼物' } },
      { art: require('@/assets/bond/checkin-bloom.webp'), text: { en: 'Our Bond shows what the next level takes, and what it brings', 'zh-Hans': '亲密度页面会告诉你：离下一级还差什么，升级会得到什么' } },
      { art: require('@/assets/keepsakes/flower-key.webp'), text: { en: 'Forgot your password? Reset it by email from the sign-in page', 'zh-Hans': '忘记密码？登录页用邮箱就能重设' } },
      { art: require('@/assets/bond/task-garden-time.webp'), text: { en: 'A smoother Garden, and pages that fit when you turn your phone sideways', 'zh-Hans': '花园更流畅，横屏页面也更合适' } },
    ],
    gifts: { en: 'There is a letter in your Mailbox, with three small gifts inside.', 'zh-Hans': '信箱里有一封信，里面放了三样小礼物。' },
  },
};
