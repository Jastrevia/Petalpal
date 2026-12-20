// Small words under a petal card reading (lib/petal-reading.js, lib/tarot-agent.js).
// Kept apart from PetalRing so they can be tested without React Native.
export type PetalReadingSource = { kind: 'MEMORY'; eventDate: string | null };
type Locale = 'en' | 'zh-Hans';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

// "2026-10-28" → "28 Oct" / "10月28日". The date is the account-local day the moment was saved on,
// so it is read as written, never shifted by a time zone.
function dayLabel(date: string, locale: Locale): string | null {
  const match = DAY.exec(date);
  if (!match) return null;
  const month = Number(match[2]), day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return locale === 'en' ? `${day} ${MONTHS[month - 1]}` : `${month}月${day}日`;
}

// The deeper reading may draw on at most two of the owner's saved moments. Says which days, so the
// owner can see where it came from; their words are never repeated here. Null when it drew on none.
export function readingSourcesLine(sources: unknown, locale: Locale): string | null {
  if (!Array.isArray(sources)) return null;
  const memories = sources.filter((source): source is PetalReadingSource =>
    Boolean(source) && typeof source === 'object' && (source as PetalReadingSource).kind === 'MEMORY');
  if (!memories.length) return null;
  const days = [...new Set(memories.map(source => typeof source.eventDate === 'string' ? dayLabel(source.eventDate, locale) : null)
    .filter((label): label is string => Boolean(label)))].slice(0, 2);
  if (locale === 'en') {
    if (!days.length) return 'Drew on one of your saved moments.';
    return days.length === 1 ? `Drew on your note from ${days[0]}.` : `Drew on your notes from ${days[0]} and ${days[1]}.`;
  }
  if (!days.length) return '参考了你记下的一个时刻。';
  return `参考了你${days.join('和')}的记录。`;
}

// VIP owners have a few readings each account-local week (lib/billing.js VIP_LIMITS).
export function weeklyLeftLine(left: number, locale: Locale): string {
  if (locale === 'en') return left === 0 ? "That was this week's last reading." : `${left} ${left === 1 ? 'reading' : 'readings'} left this week.`;
  return left === 0 ? '这是本周最后一次解读。' : `这周还可以解读 ${left} 次。`;
}

export function weeklyLockedLine(locale: Locale): string {
  return locale === 'en' ? "This week's readings are used up. They come back on Monday." : '这周的解读已经用完了，周一会重新开始。';
}

// Before the draw, when the deeper reading has no Event from the last seven days (lib/petal-reading.js).
export function writeEventHint(locale: Locale): { text: string; button: string } {
  return locale === 'en'
    ? { text: "You haven't written an Event in the last 7 days. Write about what's been happening, and your reading can speak to your own days.",
      button: 'Write an Event' }
    : { text: '最近 7 天你还没有写 Event。写下这几天发生的事，解读会更贴近你自己的生活。', button: '去写 Event' };
}
