import type { Letter } from './types';

// The words of the personal letters the server delivers (lib/mail-letters.js decides who gets which
// letter, when, and what gift it holds). Written as the PetalPal team, never pushy: no streaks, no
// "don't miss out". Chinese copy calls the fairy 小花仙 PPL.
export type MailGift = { foods?: number; avatarTier?: 1 | 2 };
export interface MailDelivery {
  id: string; localDate: string; gift: MailGift | null; claimed: boolean;
  granted: { foods: string[]; avatar: string | null } | null;
}
type Words = Pick<Letter, 'sender' | 'subject' | 'snippet' | 'headline' | 'body' | 'signoff' | 'signature' | 'footerQuote' | 'postmarkText'>;
type Look = Pick<Letter, 'category' | 'botanicalIcon' | 'paperTone' | 'illustrationType' | 'estimatedHeight'>;

const LOOK: Record<string, Look> = {
  'mail-welcome-1': { category: 'invitation', botanicalIcon: 'crocus', paperTone: 'cream', illustrationType: 'gazebo', estimatedHeight: 560 },
  'mail-welcome-2': { category: 'garden', botanicalIcon: 'lavender', paperTone: 'lavender', illustrationType: 'none', estimatedHeight: 420 },
  'mail-welcome-3': { category: 'garden', botanicalIcon: 'chamomile', paperTone: 'rose', illustrationType: 'none', estimatedHeight: 440 },
  'mail-welcome-4': { category: 'garden', botanicalIcon: 'sprig', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 420 },
  'mail-welcome-5': { category: 'invitation', botanicalIcon: 'bellflower', paperTone: 'aged', illustrationType: 'flower', estimatedHeight: 480 },
};

const TEAM_EN = { signoff: 'With love from the garden,', signature: 'The PetalPal team', postmarkText: 'PETALPAL · FROM US' };
const TEAM_ZH = { signoff: '来自花园的问候，', signature: 'PetalPal 团队', postmarkText: 'PETALPAL · 寄给你' };

export const MAIL_WORDS: Record<'en' | 'zh-Hans', Record<string, Words>> = {
  en: {
    'mail-welcome-1': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Welcome to your garden',
      snippet: 'A small letter from the people who planted this garden…', headline: 'Welcome. This garden is yours.',
      body: 'We are the small team behind PetalPal, and we wanted the first letter in your mailbox to be from us.\n\n'
        + 'We made PetalPal because days pass quickly and feelings pass even faster. Here, each day you write about becomes a flower. '
        + 'A heavy day grows one too, just as cared for as a bright one. Over weeks they become a garden that is only yours.\n\n'
        + 'You already chose your portrait and found three more in your collection. The golden puppy and the Maltese live here too: '
        + 'we tucked some treats into this envelope so you can say hello.',
      footerQuote: 'REFLECT ON TODAY. GROW TOWARD TOMORROW.' },
    'mail-welcome-2': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'One day, one flower',
      snippet: 'How a few words become a flower…', headline: 'One day, one flower.',
      body: 'Write a mood, even a single line, and a flower grows for that day. Plain days count. Tired days count.\n\n'
        + 'PPL, the little fairy of your garden, reads along and sometimes leaves you a thought of her own. She never judges; she just keeps you company.\n\n'
        + 'A few more treats for the dogs are inside.',
      footerQuote: 'EVERY DAY BECOMES PART OF YOUR GARDEN' },
    'mail-welcome-3': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Getting to know PPL',
      snippet: 'Every visit brings you a little closer…', headline: 'Getting to know PPL.',
      body: 'Each time you check in, write a mood or spend a moment with PPL, the two of you grow closer. '
        + 'Tap her in the Garden and open Our Bond to see what the next level brings: treats, new avatars, and from Lv 4 a new piece for the dogs to wear.\n\n'
        + 'This letter holds a new Sprout avatar for your collection.',
      footerQuote: 'SMALL CARE. A BRIGHTER WORLD.' },
    'mail-welcome-4': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Your week, in one letter',
      snippet: 'What your moods say when you look back…', headline: 'Your week, in one letter.',
      body: 'When a week holds a few moods, PetalPal can gather them into a weekly report: what lifted you, what weighed on you, '
        + 'and what kept coming back. Not a score, just a kinder way to look back.\n\n'
        + 'You can find it in the Garden once your week is done. A few treats are inside, as always.',
      footerQuote: 'LET YESTERDAY BECOME SOIL FOR TOMORROW' },
    'mail-welcome-5': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'A week together',
      snippet: 'A thank-you, and something that usually waits until Lv 6…', headline: 'Thank you for a week together.',
      body: 'A week ago this was an empty garden. Thank you for coming back to it.\n\n'
        + 'Bloom avatars usually open at Lv 6 of your bond with PPL. We wanted you to have one now: it is inside this letter.\n\n'
        + 'If anything ever feels wrong in the app, tell us through Help in the Mailbox. We read every message.',
      footerQuote: 'KEEP GROWING, ONE DAY AT A TIME' },
  },
  'zh-Hans': {
    'mail-welcome-1': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '欢迎来到你的花园',
      snippet: '种下这座花园的人，给你写了一封小信……', headline: '欢迎你，这座花园是你的。',
      body: '我们是做 PetalPal 的小团队，想让你信箱里的第一封信，来自我们。\n\n'
        + '我们做 PetalPal，是因为日子过得很快，心情过得更快。在这里，你写下的每一天都会长成一朵花。'
        + '难过的日子也会开花，和开心的日子一样被好好照顾。一周一周过去，它们会长成只属于你的花园。\n\n'
        + '你已经选好了自己的头像，收藏里还多了三个。小金毛和马尔济斯也住在这里，我们在信封里放了些狗狗点心，去和它们打个招呼吧。',
      footerQuote: '看见今天，向明天生长。' },
    'mail-welcome-2': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '一天，一朵花',
      snippet: '几句话，怎么变成一朵花……', headline: '一天，一朵花。',
      body: '写下一条心情，哪怕只有一句，这一天就会开出一朵花。平淡的日子算数，累的日子也算数。\n\n'
        + '小花仙 PPL 会陪你读，有时也会留下她自己的一句话。她不评判你，只是陪着你。\n\n'
        + '信里又放了几份狗狗点心。',
      footerQuote: '每一天，都会成为你花园的一部分。' },
    'mail-welcome-3': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '和 PPL 慢慢熟悉',
      snippet: '每一次来，都会更亲近一点……', headline: '和 PPL 慢慢熟悉。',
      body: '每次签到、写心情、在花园里陪 PPL 待一会儿，你们都会更亲近一点。'
        + '在花园里点一下她，打开「亲密度」，就能看到下一级会送什么：狗狗点心、新头像，从 Lv 4 起还有狗狗的新衣服。\n\n'
        + '这封信里装着一个新的初芽头像，送给你的收藏。',
      footerQuote: '小小照料，世界更亮。' },
    'mail-welcome-4': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '你的一周，写成一封信',
      snippet: '回头看时，心情会说些什么……', headline: '你的一周，写成一封信。',
      body: '一周里写下几条心情，PetalPal 就能把它们整理成一份周报：什么让你轻松，什么让你沉重，什么反复出现。'
        + '不是打分，只是换一种更温柔的方式回头看。\n\n'
        + '这一周结束后，在花园里就能找到它。信里照例放了几份点心。',
      footerQuote: '让昨天，成为明天的土壤。' },
    'mail-welcome-5': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '一起走过的一周',
      snippet: '一句谢谢，还有一份平时要到 Lv 6 才有的礼物……', headline: '谢谢你，陪花园走过一周。',
      body: '一周前，这里还是一座空空的花园。谢谢你一次次回来。\n\n'
        + '花开头像平时要和 PPL 的亲密度到 Lv 6 才开放，我们想现在就送你一个，就在这封信里。\n\n'
        + '如果 App 里有什么不对劲，在信箱的「帮助」里告诉我们，每一条我们都会看。',
      footerQuote: '慢慢生长，一天一天来。' },
  },
};

export const MAIL_GIFT_COPY = {
  en: { title: 'A gift inside', claim: 'Open the gift', claiming: 'Opening…', claimed: 'Gift received', failed: "The gift didn't open. Try again.",
    foods: (n: number) => `${n} treats for the dogs`, avatar: (tier: 1 | 2) => (tier === 2 ? 'A Bloom avatar' : 'A new Sprout avatar'),
    gotAvatar: 'Added to your avatars', keepFirst: 'Open the gift before putting this letter away' },
  'zh-Hans': { title: '信里的礼物', claim: '打开礼物', claiming: '正在打开…', claimed: '礼物已收下', failed: '礼物没打开，再试一次。',
    foods: (n: number) => `${n} 份狗狗点心`, avatar: (tier: 1 | 2) => (tier === 2 ? '一个花开头像' : '一个新的初芽头像'),
    gotAvatar: '已放进你的头像收藏', keepFirst: '先打开礼物，再把信收起来' },
};

/** The delivered letter as a Mailbox letter in the owner's language, or null for an id this app does not know. */
export function mailLetter(delivery: MailDelivery, locale: string, read: boolean): Letter | null {
  const zh = locale === 'zh-Hans';
  const words = MAIL_WORDS[zh ? 'zh-Hans' : 'en'][delivery.id], look = LOOK[delivery.id];
  if (!words || !look) return null;
  const [, month, day] = delivery.localDate.split('-').map(Number);
  const date = zh ? `${month}月${day}日` : new Date(Date.UTC(2000, month - 1, day)).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { id: delivery.id, ...words, ...look, date, read };
}
