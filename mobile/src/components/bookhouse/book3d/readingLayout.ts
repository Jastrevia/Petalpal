// The two arrangements of a journal page:
//  • preview — on the right page of the whole spread: date, title, a few lines, "Tap the page to read" (pages.ts);
//  • reading — the page brought close: the full entry reflowed at a comfortable size, scrolling under a fixed header.
// The reading arrangement is drawn twice from these numbers: live React Native text while the reader is on the page,
// and a Skia picture of the same page (at the same scroll position) whenever the leaf itself has to move — a turn, or
// leaning back out. Both use EB Garamond at the same sizes, so the hand-over is not visible.

export type ReadingMetrics = {
  width: number; height: number;
  padLeft: number; padRight: number; padTop: number; padBottom: number;
  weekday: { size: number; line: number; spacing: number };
  date: { size: number; line: number };
  grown: { size: number; line: number };
  title: { size: number; line: number; maxLines: number; gap: number };
  rule: { gap: number };
  body: { size: number; line: number; paragraphGap: number };
  actions: { size: number };
};

const round = (n: number) => Math.round(n * 2) / 2;

/** Text sizes follow the page width (a phone's page is ~360–420 pt wide) within comfortable reading bounds. */
export function readingMetrics(width: number, height: number): ReadingMetrics {
  const k = Math.max(.92, Math.min(1.2, width / 370));
  const body = round(Math.max(16.5, Math.min(20, 17.5 * k)));
  return {
    width, height,
    // The gutter side keeps clear of the binding's curve and the gilt corners.
    padLeft: Math.round(width * .118), padRight: Math.round(width * .1),
    padTop: Math.round(height * .082), padBottom: Math.round(height * .075),
    weekday: { size: round(11.5 * k), line: Math.round(16 * k), spacing: 2.4 },
    date: { size: round(19 * k), line: Math.round(25 * k) },
    grown: { size: round(13 * k), line: Math.round(18 * k) },
    title: { size: round(23 * k), line: Math.round(29 * k), maxLines: 2, gap: Math.round(6 * k) },
    rule: { gap: Math.round(11 * k) },
    body: { size: body, line: Math.round(body * 1.55), paragraphGap: 0 },
    actions: { size: 36 },
  };
}

/** A journal being written: an optional title and the body. */
export type Draft = { title: string; body: string };
/** Journals are stored as one text: the title, a blank line, then the body. Words written with no title stay in the
 *  body: a text with no blank line has no title. Where that alone would be read wrongly, an invisible mark (a
 *  zero-width space) says which part is empty: before the words, no title; after the blank line, no body. */
const EMPTY = '\u200B';
export function splitJournal(content: string): Draft {
  const text = content.replace(/\r\n?/g, '\n').trim();
  if (text.startsWith(EMPTY)) return { title: '', body: text.slice(1).trim() };
  const [, first, rest] = /^([^\n]+)\n[^\S\n]*\n([\s\S]*)$/.exec(text) || [];
  if (!first || first.trim().length > 60) return { title: '', body: text };
  return { title: first.trim(), body: rest.replace(EMPTY, '').replace(/^\s*\n/, '').trimEnd() };
}
export function joinJournal(d: Draft) {
  const title = d.title.replace(/\s+/g, ' ').trim(), body = d.body.trim();
  if (title) return `${title}\n\n${body || EMPTY}`;
  // At the 2000 limit there is no room for the mark; the words matter more.
  return body.length < 2000 && splitJournal(body).title ? EMPTY + body : body;
}
