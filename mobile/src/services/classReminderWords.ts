import type { AppLocale } from './locale';

// What a class reminder says: an invitation, never a nudge about something missed. No class name, since it shows on
// a locked screen. {fairy} is her name.
export const REMINDER_WORDS = {
  en: { channel: 'After class', title: 'Class is over. Come and rest in the garden', lines: ['{fairy} has made tea, and there is a cup for you.', 'Have some water first, then see how today’s flowers are doing.',
    'It is quiet here, just right for doing nothing for a while.', 'That was a long sit. The garden is here whenever you like.'] },
  'zh-Hans': { channel: '下课提醒', title: '下课啦，来花园歇一会儿', lines: ['小花仙 {fairy} 泡好了茶，给你留了一杯。', '先喝口水，再来看看今天的花开得怎么样。',
    '花园里很安静，正好发一会儿呆。', '坐了这么久，辛苦啦。花园一直在这儿。'] },
};
/** The words for the reminder at `at`: another line each time. */
export function reminderWords(at: Date, index: number, locale: AppLocale, fairy: string) {
  const words = REMINDER_WORDS[locale];
  return { title: words.title, body: words.lines[(at.getDate() + index) % words.lines.length].replace('{fairy}', fairy) };
}
