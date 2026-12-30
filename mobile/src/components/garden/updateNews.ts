import type { BondLocale } from '../bond/bondCopy';

// What the Garden's update card says, by the id of the letter that brings the same news
// (lib/mail-letters.js UPDATE_LETTERS, mailLetters.ts). The card shows only when that letter is here
// and unread, so adding the next version is: a letter on the server, its words, and an entry here.
// A picture that `fills` its circle has a background of its own.
// More news under the same letter: change its words and items, and raise `edition`. The card then shows once more, also to
// someone who has read the letter, which now holds the new words.
export type UpdateNews = { edition: number; items: { art: number; fills?: boolean; text: Record<BondLocale, string> }[]; gifts: Record<BondLocale, string> };

export const UPDATE_NEWS: Record<string, UpdateNews> = {
  // Everything since 1.0, the version in the App Store until now. No version number: 1.0.2 gets most of this over the air.
  'mail-update-1-0-2': {
    edition: 2,
    items: [
      { art: require('@/assets/bond/ppl-portrait.webp'), fills: true, text: { en: 'PPL answers what you write: glad, nervous, angry or sad', 'zh-Hans': '小花仙会回应你写下的事，开心、紧张、生气、难过都可以' } },
      { art: require('@/assets/garden/flower-feelings/notice.webp'), text: { en: 'With AI on, the feelings in an Event glow around its flower: a small sun, a rainbow, a little rain', 'zh-Hans': '打开 AI 后，事件里的心情会围着花发光：小太阳、彩虹、小雨，一共十八种' } },
      { art: require('@/assets/activities/tea-card.webp'), fills: true, text: { en: 'New: tea with PPL, with thirty-six recipes to find', 'zh-Hans': '新活动：和小花仙喝茶，三十六款食谱等你解锁' } },
      { art: require('@/assets/activities/timetable-card.webp'), fills: true, text: { en: 'New: a class timetable. Tap an hour to add a class', 'zh-Hans': '新活动：课程表，点一下就能加课' } },
      { art: require('@/assets/garden/landmarks/dog-house/dog-house.webp'), text: { en: 'The dogs live in your Garden now, with a house, nine foods and holiday outfits', 'zh-Hans': '狗狗住进了花园，有自己的小屋、九种吃的和节日新衣' } },
      { art: require('@/assets/goat-year/white.webp'), fills: true, text: { en: 'From January 1, lambs come to the Garden for the Year of the Goat, six in all', 'zh-Hans': '1 月 1 日起，羊年小羊会来花园，一共六只' } },
      { art: require('@/assets/mailbox/stamps/christmas.webp'), fills: true, text: { en: 'The Mailbox lists every letter, and letters can bring small gifts', 'zh-Hans': '信箱有了目录，来信还会带上小礼物' } },
    ],
    gifts: { en: 'There is a letter in your Mailbox, with three small gifts inside.', 'zh-Hans': '信箱里有一封信，里面放了三样小礼物。' },
  },
};
