import type { LambId } from '../../services/yearLambs';
import type { Letter } from './types';

// The words of the personal letters the server delivers (lib/mail-letters.js decides who gets which
// letter, when, and what gift it holds). Written as the PetalPal team, never pushy: no streaks, no
// "don't miss out". Chinese copy calls the fairy 小花仙 PPL.
export type HolidayId = 'new-year' | 'valentines' | 'spring-festival' | 'lantern' | 'dragon-boat' | 'qixi' | 'mid-autumn' | 'christmas';
export type HolidayTask = 'check-in' | 'feed' | 'journal' | 'event';
export const HOLIDAY_TASKS: readonly HolidayTask[] = ['check-in', 'feed', 'journal', 'event'];
export type HolidayPiece = { petId: 'puppy' | 'maltese'; id: string };
export type MailGift = { foods?: number; avatarTier?: 1 | 2 | 3; stamp?: HolidayId; pieces?: HolidayPiece[]; keepsake?: 'RARE'; lamb?: true };
/** What a letter carries beyond its words: a companion letter's numbers, a staff letter's template and note. */
export type MailDetails = { days?: number; flowers?: number; events?: number; template?: 'sorry' | 'thanks'; note?: string };
export interface MailDelivery {
  id: string; localDate: string; gift: MailGift | null; claimed: boolean;
  granted: { foods: string[]; avatar: string | null; stamp?: HolidayId; pieces?: HolidayPiece[]; keepsake?: string | null; lamb?: LambId | null } | null;
  /** The keepsake a claimed letter gave, with PPL's note, in both languages. */
  keepsake?: { id: string; name: Record<'en' | 'zh-Hans', string>; note: Record<'en' | 'zh-Hans', string> };
  holiday?: HolidayId; year?: number; details?: MailDetails;
  /** A holiday letter whose pieces are earned: what was done in the holiday's week, until they are given. */
  tasks?: { done: HolidayTask[]; needed: number; until: string; open: boolean };
}
type Words = Pick<Letter, 'sender' | 'subject' | 'snippet' | 'headline' | 'body' | 'signoff' | 'signature' | 'footerQuote' | 'postmarkText'>;
type Look = Pick<Letter, 'category' | 'botanicalIcon' | 'paperTone' | 'illustrationType' | 'estimatedHeight'>;

const LOOK: Record<string, Look> = {
  'mail-welcome-1': { category: 'invitation', botanicalIcon: 'crocus', paperTone: 'cream', illustrationType: 'none', estimatedHeight: 640 },
  'mail-welcome-2': { category: 'garden', botanicalIcon: 'lavender', paperTone: 'lavender', illustrationType: 'none', estimatedHeight: 560 },
  'mail-welcome-3': { category: 'garden', botanicalIcon: 'chamomile', paperTone: 'rose', illustrationType: 'none', estimatedHeight: 580 },
  'mail-welcome-4': { category: 'garden', botanicalIcon: 'sprig', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 560 },
  'mail-welcome-5': { category: 'invitation', botanicalIcon: 'bellflower', paperTone: 'aged', illustrationType: 'none', estimatedHeight: 600 },
  // Holiday letters (one per holiday each year; the year is not part of these keys).
  'mail-holiday-new-year': { category: 'seasonal', botanicalIcon: 'crocus', paperTone: 'cream', illustrationType: 'none', estimatedHeight: 580 },
  'mail-holiday-valentines': { category: 'seasonal', botanicalIcon: 'chamomile', paperTone: 'rose', illustrationType: 'none', estimatedHeight: 640 },
  'mail-holiday-spring-festival': { category: 'seasonal', botanicalIcon: 'sprig', paperTone: 'rose', illustrationType: 'none', estimatedHeight: 640 },
  'mail-holiday-lantern': { category: 'seasonal', botanicalIcon: 'bellflower', paperTone: 'aged', illustrationType: 'none', estimatedHeight: 580 },
  'mail-holiday-dragon-boat': { category: 'seasonal', botanicalIcon: 'sprig', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 580 },
  'mail-holiday-qixi': { category: 'seasonal', botanicalIcon: 'lavender', paperTone: 'lavender', illustrationType: 'none', estimatedHeight: 580 },
  'mail-holiday-mid-autumn': { category: 'seasonal', botanicalIcon: 'chamomile', paperTone: 'aged', illustrationType: 'none', estimatedHeight: 640 },
  'mail-holiday-christmas': { category: 'seasonal', botanicalIcon: 'sprig', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 640 },
  // Companion (30, 100, 365 days), come-back, beta thank-you and staff letters (lib/mail-letters.js).
  'mail-companion-30': { category: 'garden', botanicalIcon: 'crocus', paperTone: 'cream', illustrationType: 'none', estimatedHeight: 620 },
  'mail-companion-100': { category: 'garden', botanicalIcon: 'bellflower', paperTone: 'lavender', illustrationType: 'none', estimatedHeight: 620 },
  'mail-companion-365': { category: 'garden', botanicalIcon: 'chamomile', paperTone: 'aged', illustrationType: 'none', estimatedHeight: 640 },
  'mail-back': { category: 'invitation', botanicalIcon: 'lavender', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 580 },
  'mail-beta-beta-gift-2026-10': { category: 'invitation', botanicalIcon: 'crocus', paperTone: 'rose', illustrationType: 'none', estimatedHeight: 640 },
  // What a new version brought; the same news is on the Garden's card (garden/updateNews.ts).
  'mail-update-1-0-2': { category: 'garden', botanicalIcon: 'crocus', paperTone: 'sage', illustrationType: 'none', estimatedHeight: 900 },
  'mail-staff-sorry': { category: 'system', botanicalIcon: 'sprig', paperTone: 'cream', illustrationType: 'none', estimatedHeight: 600 },
  'mail-staff-thanks': { category: 'system', botanicalIcon: 'lavender', paperTone: 'lavender', illustrationType: 'none', estimatedHeight: 600 },
};

// A painting for each letter (2026-12-16, in the stamps' watercolor style), shown above its headline.
const ART: Record<string, number> = {
  'mail-welcome-1': require('@/assets/mailbox/letters/welcome-1.webp'),
  'mail-welcome-2': require('@/assets/mailbox/letters/welcome-2.webp'),
  'mail-welcome-3': require('@/assets/mailbox/letters/welcome-3.webp'),
  'mail-welcome-4': require('@/assets/mailbox/letters/welcome-4.webp'),
  'mail-welcome-5': require('@/assets/mailbox/letters/welcome-5.webp'),
  'mail-holiday-new-year': require('@/assets/mailbox/letters/new-year.webp'),
  'mail-holiday-valentines': require('@/assets/mailbox/letters/valentines.webp'),
  'mail-holiday-spring-festival': require('@/assets/mailbox/letters/spring-festival.webp'),
  'mail-holiday-lantern': require('@/assets/mailbox/letters/lantern.webp'),
  'mail-holiday-dragon-boat': require('@/assets/mailbox/letters/dragon-boat.webp'),
  'mail-holiday-qixi': require('@/assets/mailbox/letters/qixi.webp'),
  'mail-holiday-mid-autumn': require('@/assets/mailbox/letters/mid-autumn.webp'),
  'mail-holiday-christmas': require('@/assets/mailbox/letters/christmas.webp'),
  'mail-companion-30': require('@/assets/mailbox/letters/companion-30.webp'),
  'mail-companion-100': require('@/assets/mailbox/letters/companion-100.webp'),
  'mail-companion-365': require('@/assets/mailbox/letters/companion-365.webp'),
  'mail-back': require('@/assets/mailbox/letters/back.webp'),
  'mail-beta-beta-gift-2026-10': require('@/assets/mailbox/letters/beta.webp'),
  'mail-update-1-0-2': require('@/assets/mailbox/letters/staff-thanks.webp'),
  'mail-staff-sorry': require('@/assets/mailbox/letters/staff-sorry.webp'),
  'mail-staff-thanks': require('@/assets/mailbox/letters/staff-thanks.webp'),
};

// Christmas 2026 gave its pieces for nothing; from 2027 they are earned like the others (lib/mail-letters.js).
// Every holiday's pieces can be worn (holidayArt.ts `wearable`).
const piecesEn = (what: string) => `For the dogs there is ${what}. Any three of the four small things below, whenever you like this week, and it is theirs. To put it on, tap a dog in the Garden, then Dress up, Holiday.`;
const piecesZh = (what: string) => `还有给两只狗狗的礼物：${what}。这一周里，下面四件小事随意做三件，礼物就是它们的了。在花园里点一下狗狗，选「换装」，再选「节日」就能穿上。`;
const CHRISTMAS_EN = piecesEn('a gold star on a red ribbon for the golden puppy and a gold bell to match for the Maltese, both glowing softly after dark');
const CHRISTMAS_ZH = piecesZh('小金毛的是红丝带系着的金色星星，马尔济斯的是一颗配套的金色铃铛，天黑以后都会发光');
const WEAR_EN = 'There is something for the dogs too: a gold star on a red ribbon for the golden puppy, and a gold bell to match for the Maltese. To put them on, tap a dog in the Garden, then Dress up, Holiday. After dark they glow, so you can find the dogs at night.';
const WEAR_ZH = '还有给两只狗狗的礼物：小金毛的是红丝带系着的金色星星，马尔济斯的是一颗配套的金色铃铛。在花园里点一下狗狗，选「换装」，再选「节日」就能戴上。天黑以后它们会发光，晚上也能看清狗狗在哪儿。';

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
    'mail-holiday-new-year': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Happy New Year',
      snippet: 'A first letter for a new year…', headline: 'Happy New Year.',
      body: 'A new year does not ask you to become someone new. Whatever last year held, it is soil now, and the garden keeps all of it.\n\n'
        + 'We are glad you are here for the first days of this one. Inside is a New Year stamp for your Holiday album, and a few treats for the dogs.',
      footerQuote: 'LET YESTERDAY BECOME SOIL FOR TOMORROW' },
    'mail-holiday-valentines': { ...TEAM_EN, sender: 'The PetalPal team', subject: "For Valentine's Day",
      snippet: 'A day for the people we love, you included…', headline: "Happy Valentine's Day.",
      body: "Today is for the people you love, and that includes you. Whether today feels warm or a little lonely, both are welcome in the garden.\n\n"
        + "Inside is a Valentine's stamp for your Holiday album and a few treats. " + piecesEn('a small rose garland each, a matching pair'),
      footerQuote: 'SMALL CARE. A BRIGHTER WORLD.' },
    'mail-holiday-spring-festival': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Happy Lunar New Year',
      snippet: 'Red lanterns, plum blossom, and something for the dogs…', headline: 'Happy Lunar New Year.',
      body: 'Wherever you are spending the new year, at a full table or far from home, we hope it finds you well.\n\n'
        + 'Inside is a Spring Festival stamp for your Holiday album and a few treats. ' + piecesEn('a red brocade cape each, with gold clouds, plum blossom and a white fur trim'),
      footerQuote: 'KEEP GROWING, ONE DAY AT A TIME' },
    'mail-holiday-lantern': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'The Lantern Festival',
      snippet: 'The first full moon of the year…', headline: 'Happy Lantern Festival.',
      body: 'The first full moon of the year, and the last night of the new year celebrations. We hope there is something warm and sweet near you tonight.\n\n'
        + 'Inside is a Lantern Festival stamp for your Holiday album, and a few treats for the dogs.',
      footerQuote: 'EVERY DAY BECOMES PART OF YOUR GARDEN' },
    'mail-holiday-dragon-boat': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'The Dragon Boat Festival',
      snippet: 'Zongzi, willows and early summer…', headline: 'Happy Dragon Boat Festival.',
      body: 'Early summer, long days, zongzi tied with red string. We hope today gives you a moment to slow down.\n\n'
        + 'Inside is a Dragon Boat stamp for your Holiday album, and a few treats for the dogs.',
      footerQuote: 'REFLECT ON TODAY. GROW TOWARD TOMORROW.' },
    'mail-holiday-qixi': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'For Qixi',
      snippet: 'A bridge of magpies across the stars…', headline: 'Happy Qixi.',
      body: 'Tonight, the story goes, the magpies build a bridge across the river of stars so two people can meet. '
        + 'If someone you miss is far away, we hope this night brings them a little closer.\n\n'
        + 'Inside is a Qixi stamp for your Holiday album, and a few treats for the dogs.',
      footerQuote: 'SMALL CARE. A BRIGHTER WORLD.' },
    'mail-holiday-mid-autumn': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Happy Mid-Autumn Festival',
      snippet: 'The roundest moon of the year…', headline: 'Happy Mid-Autumn Festival.',
      body: 'The same moon is over everyone tonight, however far apart. We hope you get to look up at it for a moment.\n\n'
        + 'Inside is a Mid-Autumn stamp for your Holiday album and a few treats. ' + piecesEn('a mooncake hair clip each, blue for the golden puppy and pink for the Maltese, with a jade rabbit in the moon'),
      footerQuote: 'EVERY DAY BECOMES PART OF YOUR GARDEN' },
    'mail-holiday-christmas': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Merry Christmas',
      snippet: 'A candle, some snow, and something for the dogs…', headline: 'Merry Christmas.',
      body: 'The year is nearly done. Busy or quiet, together or alone, we hope you find a warm corner today.\n\n'
        + 'Inside is a Christmas stamp for your Holiday album and a few treats. ' + CHRISTMAS_EN,
      footerQuote: 'KEEP GROWING, ONE DAY AT A TIME' },
    'mail-companion-30': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Thirty days together',
      snippet: 'A month ago, your garden was bare soil…', headline: 'Thirty days.',
      body: 'A month ago, this garden was bare soil. {stats}\n\n'
        + 'Whatever those days held, they are part of the garden now. Thank you for letting us keep you company.\n\n'
        + 'A few treats for the dogs are tucked in with this letter.',
      footerQuote: 'Every day becomes part of your garden.' },
    'mail-companion-100': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'One hundred days',
      snippet: 'A hundred days of your garden…', headline: 'One hundred days.',
      body: 'Your garden is a hundred days old today. {stats}\n\n'
        + 'Some of those days were bright and some were heavy. Each one grew something, and each one counts.\n\n'
        + 'In this letter is a Bloom avatar, one that usually waits for bond level 6, and treats for the dogs.',
      footerQuote: 'Keep growing, one day at a time.' },
    'mail-companion-365': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'A year in your garden',
      snippet: 'Four seasons have passed through your garden…', headline: 'A whole year.',
      body: 'A year ago today, your garden began. Four seasons have passed through it since. {stats}\n\n'
        + 'Look back if you like: every flower there is a day you lived. Then look ahead. There is room for many more.\n\n'
        + 'In this letter is a Starlight avatar, one that usually waits for bond level 14, and a big bag of treats for the dogs.',
      footerQuote: 'Reflect on today. Grow toward tomorrow.' },
    'mail-back': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Your garden kept your place',
      snippet: 'Everything is just where you left it…', headline: 'Welcome back.',
      body: 'Your garden stayed just as you left it, and the dogs kept an eye on things.\n\n'
        + 'There is nothing to catch up on. Start wherever today finds you.\n\n'
        + 'A few treats for the dogs are in this letter.',
      footerQuote: 'Your garden is here whenever you are.' },
    'mail-beta-beta-gift-2026-10': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Thank you for coming early',
      snippet: 'You were here while the garden was still being built…', headline: 'Thank you, early gardener.',
      body: 'You came while PetalPal was still being built: rough edges, odd bugs and all. '
        + 'Many of the things that work well now are here because people like you tried them first and told us what felt wrong.\n\n'
        + 'In this letter is a Starlight avatar, one that usually waits for bond level 14, and treats for the dogs. A small thanks for a big help.',
      footerQuote: 'Every day becomes part of your garden.' },
    'mail-update-1-0-2': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'New in your garden',
      snippet: 'What is new in the garden, and three small things for you…', headline: 'The garden has a lot of new things.',
      body: 'We have been busy in the garden, and wanted to tell you ourselves what is new.\n\n'
        + 'PPL answers now. Write down something that happened, and she is glad with you, or keeps you company for a while. With AI on, the feelings in your words glow around that flower in the Garden: a small sun, a rainbow, a little rain.\n\n'
        + 'There are two new things to do. Make tea with PPL, with twelve ingredients and thirty-six recipes to find. Or keep your classes in a timetable, one tap for each.\n\n'
        + 'The dogs live in the Garden now, with a house of their own, nine foods and holiday outfits. The Silktail Fox comes by on special days. And from January 1, lambs arrive for the Year of the Goat, six in all.\n\n'
        + 'The Mailbox has a list, and letters can bring gifts, like this one. Our Bond shows what the next level takes and what it brings. If you forget your password, you can reset it by email. The Garden moves more smoothly, and pages fit better when your phone is on its side.\n\n'
        + 'We tucked three things into this envelope: a Bloom avatar, a rare keepsake PPL had been saving, and a few treats for the dogs. Thank you for being here.',
      footerQuote: 'KEEP GROWING, ONE DAY AT A TIME' },
    'mail-staff-sorry': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'We fixed it',
      snippet: 'About the problem you told us about…', headline: 'Thank you for telling us.',
      body: 'Something in PetalPal did not work the way it should, and you took the time to tell us. We found it and fixed it. Sorry for the trouble.\n\n'
        + 'A small gift is in this letter, to say thank you.',
      footerQuote: 'Keep growing, one day at a time.' },
    'mail-staff-thanks': { ...TEAM_EN, sender: 'The PetalPal team', subject: 'Your note helped',
      snippet: 'About what you wrote to us…', headline: 'Thank you for writing to us.',
      body: 'You wrote to us about PetalPal, and we read every word. What you shared is helping shape what we build next.\n\n'
        + 'A small gift is in this letter, to say thank you.',
      footerQuote: 'Every day becomes part of your garden.' },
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
    'mail-holiday-new-year': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '新年快乐',
      snippet: '新一年的第一封信……', headline: '新年快乐。',
      body: '新的一年，不需要你变成一个新的人。去年发生的一切，都已经成了土壤，花园都替你收着。\n\n'
        + '谢谢你在新年的头几天来到这里。信里有一枚新年邮票，放进你的节日纪念册，还有几份狗狗点心。',
      footerQuote: '让昨天，成为明天的土壤。' },
    'mail-holiday-valentines': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '情人节快乐',
      snippet: '今天属于你爱的人，也属于你自己……', headline: '情人节快乐。',
      body: '今天属于你爱的人，也包括你自己。今天是温暖也好，有一点孤单也好，花园都欢迎。\n\n'
        + '信里有一枚情人节邮票，放进你的节日纪念册，还有几份狗狗点心。' + piecesZh('一只一条玫瑰小花环，正好是一对'),
      footerQuote: '小小照料，世界更亮。' },
    'mail-holiday-spring-festival': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '春节快乐',
      snippet: '红灯笼、梅花，还有给狗狗的礼物……', headline: '春节快乐。',
      body: '不管你今年在哪里过年，是一桌热闹，还是远在他乡，都希望新的一年待你温柔。\n\n'
        + '信里有一枚春节邮票，放进你的节日纪念册，还有几份狗狗点心。' + piecesZh('一只一件大红锦披风，绣着金色祥云和梅花，镶着白毛边'),
      footerQuote: '慢慢生长，一天一天来。' },
    'mail-holiday-lantern': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '元宵节快乐',
      snippet: '一年里的第一个满月……', headline: '元宵节快乐。',
      body: '一年里的第一个满月，也是年味的最后一晚。希望今晚你身边，有一碗热乎乎、甜甜的汤圆。\n\n'
        + '信里有一枚元宵节邮票，放进你的节日纪念册，还有几份狗狗点心。',
      footerQuote: '每一天，都会成为你花园的一部分。' },
    'mail-holiday-dragon-boat': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '端午安康',
      snippet: '粽子、柳枝和初夏……', headline: '端午安康。',
      body: '初夏，白天变长了，粽子系着红绳。希望今天能给你一点慢下来的时间。\n\n'
        + '信里有一枚端午邮票，放进你的节日纪念册，还有几份狗狗点心。',
      footerQuote: '看见今天，向明天生长。' },
    'mail-holiday-qixi': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '七夕快乐',
      snippet: '星河上的一座鹊桥……', headline: '七夕快乐。',
      body: '传说今晚，喜鹊会在星河上搭起一座桥，让两个人相见。如果你想念的人在远方，希望今晚能让你们近一点。\n\n'
        + '信里有一枚七夕邮票，放进你的节日纪念册，还有几份狗狗点心。',
      footerQuote: '小小照料，世界更亮。' },
    'mail-holiday-mid-autumn': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '中秋快乐',
      snippet: '一年里最圆的月亮……', headline: '中秋快乐。',
      body: '今晚，不管隔得多远，大家头顶都是同一个月亮。希望你能抬头看它一会儿。\n\n'
        + '信里有一枚中秋邮票，放进你的节日纪念册，还有几份狗狗点心。' + piecesZh('一只一枚月饼发夹，小金毛是蓝色的，马尔济斯是粉色的，月牙里还坐着一只玉兔'),
      footerQuote: '每一天，都会成为你花园的一部分。' },
    'mail-holiday-christmas': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '圣诞快乐',
      snippet: '一支蜡烛，一点雪，还有给狗狗的礼物……', headline: '圣诞快乐。',
      body: '这一年快要走完了。忙也好，闲也好，热闹也好，一个人也好，希望你今天能找到一个暖和的角落。\n\n'
        + '信里有一枚圣诞邮票，放进你的节日纪念册，还有几份狗狗点心。' + CHRISTMAS_ZH,
      footerQuote: '慢慢生长，一天一天来。' },
    'mail-companion-30': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '一起走过 30 天',
      snippet: '一个月前，这里还是一片空地……', headline: '30 天了。',
      body: '一个月前，这里还是一片空地。{stats}\n\n'
        + '这些日子里有过什么，都已经成了花园的一部分。谢谢你让我们陪着你。\n\n'
        + '信里夹了几份狗狗点心。',
      footerQuote: '每一天，都会成为你花园的一部分。' },
    'mail-companion-100': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '一起走过 100 天',
      snippet: '你的花园，今天一百天了……', headline: '100 天了。',
      body: '你的花园今天一百天了。{stats}\n\n'
        + '这些日子有明亮的，也有沉重的。每一天都长出了些什么，每一天都算数。\n\n'
        + '信里有一个花开头像，平时要到亲密度 Lv 6 才有，还有几份狗狗点心。',
      footerQuote: '慢慢生长，一天一天来。' },
    'mail-companion-365': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '一起走过一年',
      snippet: '四季都从你的花园里走过了……', headline: '一整年了。',
      body: '一年前的今天，你的花园开始了。四季都从这里走过。{stats}\n\n'
        + '想回头看看也好：那里的每一朵花，都是你过过的一天。再往前看，还有很多空地。\n\n'
        + '信里有一个星光头像，平时要到亲密度 Lv 14 才有，还有一大袋狗狗点心。',
      footerQuote: '看见今天，向明天生长。' },
    'mail-back': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '花园一直在',
      snippet: '一切都还是你离开时的样子……', headline: '欢迎回来。',
      body: '花园还是你离开时的样子，狗狗们一直替你看着。\n\n'
        + '不用补上什么，今天想从哪里开始都可以。\n\n'
        + '信里夹了几份狗狗点心。',
      footerQuote: '花园一直在这里，等你回来。' },
    'mail-beta-beta-gift-2026-10': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '谢谢你，早早来到这里',
      snippet: '你来的时候，这座花园还在搭建……', headline: '谢谢你，最早的园丁。',
      body: '你来的时候，PetalPal 还在搭建：有毛边，也有奇怪的 bug。现在很多好用的地方，都是因为有你这样的人先用了，再告诉我们哪里不对。\n\n'
        + '信里有一个星光头像，平时要到亲密度 Lv 14 才有，还有几份狗狗点心。小小的谢意，谢谢你帮了大忙。',
      footerQuote: '每一天，都会成为你花园的一部分。' },
    'mail-update-1-0-2': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '花园里的新东西',
      snippet: '花园里多了些什么，还有三样小礼物…', headline: '花园里添了好多新东西。',
      body: '这段时间我们一直在花园里忙，想亲口告诉你多了些什么。\n\n'
        + '小花仙 PPL 会回应你了。写下一件事，开心时她替你高兴，难过时她陪你待一会儿。打开 AI 后，你字里的心情还会围着花园里那朵花发光：小太阳、彩虹、一场小雨。\n\n'
        + '多了两件可以做的事。一件是和小花仙喝茶，十二种材料，三十六款食谱，等你慢慢解锁。一件是课程表，点一下就能加课。\n\n'
        + '狗狗住进了花园，有自己的小屋、九种吃的和节日新衣。特别的日子里，绢尾狐会来做客。从 1 月 1 日起，羊年的小羊也会来，一共六只。\n\n'
        + '信箱有了目录，来信会带上小礼物，就像这一封。亲密度页面会告诉你，离下一级还差什么，升级会得到什么。忘记密码的话，用邮箱就能重设。花园更流畅，手机横过来时页面也更合适。\n\n'
        + '随信放了三样小东西：一个花开头像，一件小花仙 PPL 悄悄收着的稀有信物，还有几份狗狗点心。谢谢你一直在这里。',
      footerQuote: '慢慢生长，一天一天来。' },
    'mail-staff-sorry': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '我们修好了',
      snippet: '关于你告诉我们的那个问题……', headline: '谢谢你告诉我们。',
      body: 'PetalPal 有个地方没有好好工作，你花时间告诉了我们。我们找到了问题，已经修好。给你添麻烦了，对不起。\n\n'
        + '信里有一份小礼物，谢谢你。',
      footerQuote: '慢慢生长，一天一天来。' },
    'mail-staff-thanks': { ...TEAM_ZH, sender: 'PetalPal 团队', subject: '你的话帮了我们',
      snippet: '关于你写给我们的话……', headline: '谢谢你写信给我们。',
      body: '你给 PetalPal 写了反馈，我们每个字都认真读了。你说的话，正在帮我们决定接下来做什么。\n\n'
        + '信里有一份小礼物，谢谢你。',
      footerQuote: '每一天，都会成为你花园的一部分。' },
  },
};

export const MAIL_GIFT_COPY = {
  en: { title: 'Attached', claim: 'Claim', claiming: 'Claiming…', claimed: 'Claimed', failed: "The gift didn't open. Try again.",
    foods: (n: number) => `${n} treats for the dogs`, avatar: (tier: 1 | 2 | 3) => (tier === 3 ? 'A Starlight avatar' : tier === 2 ? 'A Bloom avatar' : 'A new Sprout avatar'),
    lamb: 'A lamb, one of six', gotLamb: (name: string) => `${name}. It is in Collection now.`,
    keepsake: 'A rare keepsake from PPL', gotKeepsake: 'Added to My keepsakes',
    gotAvatar: 'Added to your avatars', keepFirst: 'Open the gift before putting this letter away',
    stamp: (name: string) => `The ${name} stamp`, gotStamp: 'Added to your Holiday album',
    piece: (name: string, pet: string) => `${name} for ${pet}`, notWearable: 'Outfits wait in the Holiday album until the dogs can wear them',
    wearable: 'To wear: tap a dog in the Garden, then Dress up, Holiday',
    tasksTitle: (done: number, needed: number, until: string) => `For the outfits: any ${needed} by ${until} (${done} / ${needed})`,
    tasksReady: 'All done. The outfits are ready.', tasksOver: "This week is over. The outfits come again with next year's letter.", claimOutfits: 'Claim outfits', taskDone: 'done',
    tasks: { 'check-in': 'Check in with PPL', feed: 'Feed a dog', journal: 'Write a journal page', event: 'Save an Event' },
    day: (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }) },
  'zh-Hans': { title: '附件', claim: '领取', claiming: '正在领取…', claimed: '已领取', failed: '礼物没打开，再试一次。',
    foods: (n: number) => `${n} 份狗狗点心`, avatar: (tier: 1 | 2 | 3) => (tier === 3 ? '一个星光头像' : tier === 2 ? '一个花开头像' : '一个新的初芽头像'),
    lamb: '一只小羊，六只里随机一只', gotLamb: (name: string) => `${name}来了，已放进「收藏」`,
    keepsake: 'PPL 的一件稀有信物', gotKeepsake: '已放进「我的信物」',
    gotAvatar: '已放进你的头像收藏', keepFirst: '先打开礼物，再把信收起来',
    stamp: (name: string) => `一枚${name}邮票`, gotStamp: '已放进你的节日纪念册',
    piece: (name: string, pet: string) => `给${pet}的「${name}」`, notWearable: '新衣先收在节日纪念册，狗狗暂时还穿不上',
    wearable: '在花园点一下狗狗，选「换装」，再选「节日」就能戴上',
    tasksTitle: (done: number, needed: number, until: string) => `领新衣：到${until}为止，任选 ${needed} 件（${done} / ${needed}）`,
    tasksReady: '都做好了，新衣可以领了。', tasksOver: '这一周过去了，明年的信会再带新衣来。', claimOutfits: '领取新衣', taskDone: '已完成',
    tasks: { 'check-in': '和 PPL 签到', feed: '喂一次狗狗', journal: '写一页日记', event: '记一件事' },
    day: (iso: string) => `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日` },
};

// A companion letter's sentence about the owner's own numbers, leaving out what is zero.
export function companionStats(details: MailDetails | undefined, zh: boolean): string {
  const events = details?.events ?? 0, flowers = details?.flowers ?? 0;
  if (zh) {
    const parts = [events ? `写下了 ${events} 件事` : '', flowers ? `种出了 ${flowers} 朵花` : ''].filter(Boolean);
    return parts.length ? `从那时起，你${parts.join('，')}。` : '有些日子很安静，花园也一直在这里。';
  }
  const count = (n: number, one: string, many: string) => (n === 1 ? `one ${one}` : `${n} ${many}`);
  const parts = [events ? `wrote ${count(events, 'event', 'events')}` : '', flowers ? `grew ${count(flowers, 'flower', 'flowers')}` : ''].filter(Boolean);
  return parts.length ? `Since then you have ${parts.join(' and ')}.` : 'Some days were quiet, and the garden kept its place all the same.';
}

// The words and look a delivery uses: one per holiday, one for every come-back letter, one per staff template.
function letterKey(delivery: MailDelivery): string {
  if (delivery.holiday) return `mail-holiday-${delivery.holiday}`;
  if (delivery.id.startsWith('mail-back-')) return 'mail-back';
  if (delivery.id.startsWith('mail-staff-')) return `mail-staff-${delivery.details?.template === 'sorry' ? 'sorry' : 'thanks'}`;
  return delivery.id;
}

// The 2027 New Year's and Spring Festival letters also bring a Year of the Goat lamb: one more paragraph.
export const LAMB_LINES: Record<'en' | 'zh-Hans', string> = {
  en: 'It is the Year of the Goat, so a lamb has come along too. Nobody knows which one until you open the gift. There are six, and yours are waiting in Collection.',
  'zh-Hans': '2027 是羊年，所以还有一只小羊跟着信一起来了。是哪一只，打开礼物才知道。小羊一共六只，都在「收藏」里等你。',
};

/** The delivered letter as a Mailbox letter in the owner's language, or null for an id this app does not know. */
export function mailLetter(delivery: MailDelivery, locale: string, read: boolean): Letter | null {
  const zh = locale === 'zh-Hans';
  const key = letterKey(delivery);
  const found = MAIL_WORDS[zh ? 'zh-Hans' : 'en'][key], look = LOOK[key];
  if (!found || !look) return null;
  const given = delivery.holiday === 'christmas' && (delivery.year ?? 0) <= 2026 ? found.body.replace(zh ? CHRISTMAS_ZH : CHRISTMAS_EN, () => (zh ? WEAR_ZH : WEAR_EN)) : found.body;
  const body = given.replace('{stats}', () => companionStats(delivery.details, zh)) + (delivery.gift?.lamb ? `\n\n${LAMB_LINES[zh ? 'zh-Hans' : 'en']}` : '');
  const words = { ...found, body };
  const note = delivery.details?.note?.trim();
  const [, month, day] = delivery.localDate.split('-').map(Number);
  const date = zh ? `${month}月${day}日` : new Date(Date.UTC(2000, month - 1, day)).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { id: delivery.id, ...words, ...look, art: ART[key], date, read, ...(note ? { postscript: `${zh ? '附言：' : 'P.S. '}${note}` } : {}) };
}
