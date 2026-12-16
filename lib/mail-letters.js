// Personal letters with gifts (Mailbox). Unlike the five shared letters (lib/mailbox.js), these
// are delivered to one owner and may carry a gift the owner claims once.
//
// The welcome series: five letters, the first on the owner's first visit after this shipped (the
// Garden loads the Mailbox state on every visit), then at most one more per later local day in the
// account timezone (User.timezone, see time.md), never before its `day` counted from the first.
// Coming back after a long gap brings the next letter, never all of them at once, and none is lost.
//
// Gifts: treats (lib/garden-pets.js ledger, reason MAIL) and library avatars (AvatarOwnership,
// source MAIL). An avatar gift is one the owner does not own yet, of its tier or, once those are
// all owned, of a lower one; with none left the letter gives treats instead. An owned avatar of a
// tier the bond level has not opened can still be worn (the avatar picker lists owned first).
// Holiday letters (lib/holidays.js): one per holiday per year, delivered on the first visit in the
// week from the holiday (the account's local day). Each holds that holiday's stamp, five treats and,
// for the Spring Festival, Mid-Autumn and Christmas, a holiday piece for each dog. The stamps and
// pieces are not stored apart: they are what the owner's claimed holiday letters granted (the app's
// Holiday album lists them). A piece is given once: a later year's letter gives treats in its place.
// The pieces cannot be worn yet (each needs its own painted dressed animation of the dog); for now
// they are kept in the album.
// Every grant is keyed by the letter, so retries and races give it once. The letter text lives in
// the app (mobile/src/components/mailbox/mailLetters.ts); the server owns who gets what.
import { AVATAR_IDS, avatarTier } from "./avatars.js";
import { localDateForInstant, normalizeIanaTimezone } from "./ai-periods.js";
import { daysBetween } from "./fairy-closeness.js";
import { stableFraction } from "./fairy-runtime.js";
import { giveMailFood } from "./garden-pets.js";
import { HOLIDAY_IDS, holidayDate, holidaysOpen } from "./holidays.js";

export const WELCOME_SERIES = Object.freeze([
  Object.freeze({ id: "mail-welcome-1", day: 0, gift: Object.freeze({ foods: 10 }) }),
  Object.freeze({ id: "mail-welcome-2", day: 1, gift: Object.freeze({ foods: 5 }) }),
  Object.freeze({ id: "mail-welcome-3", day: 2, gift: Object.freeze({ avatarTier: 1 }) }),
  Object.freeze({ id: "mail-welcome-4", day: 4, gift: Object.freeze({ foods: 5 }) }),
  Object.freeze({ id: "mail-welcome-5", day: 6, gift: Object.freeze({ avatarTier: 2 }) })
]);
const WELCOME_IDS = new Set(WELCOME_SERIES.map(letter => letter.id));
export const FALLBACK_FOODS = 5;
export const HOLIDAY_FOODS = 5;
// The holiday pieces, by the holiday whose letter gives them (one per dog, in its own slot).
export const HOLIDAY_PIECES = Object.freeze({
  "spring-festival": Object.freeze([Object.freeze({ petId: "puppy", id: "spring-capelet", row: "collar" }), Object.freeze({ petId: "maltese", id: "spring-bow", row: "hat" })]),
  "mid-autumn": Object.freeze([Object.freeze({ petId: "puppy", id: "moon-jade-pendant", row: "pendant" }), Object.freeze({ petId: "maltese", id: "osmanthus-capelet", row: "collar" })]),
  christmas: Object.freeze([Object.freeze({ petId: "puppy", id: "holly-wreath", row: "hat" }), Object.freeze({ petId: "maltese", id: "christmas-bell", row: "pendant" })])
});
export const holidayLetterId = (holiday, year) => `mail-holiday-${holiday}-${year}`;
const HOLIDAY_LETTER = /^mail-holiday-([a-z-]+)-(\d{4})$/;

// The letter behind an id: a welcome letter, or a holiday letter of a holiday and year the calendar
// knows; null for anything else.
export function mailLetterById(id) {
  if (typeof id !== "string") return null;
  const welcome = WELCOME_SERIES.find(letter => letter.id === id);
  if (welcome) return welcome;
  const match = HOLIDAY_LETTER.exec(id);
  if (!match || !HOLIDAY_IDS.includes(match[1]) || !holidayDate(match[1], Number(match[2]))) return null;
  const holiday = match[1], pieces = HOLIDAY_PIECES[holiday];
  return { id, holiday, year: Number(match[2]), gift: { stamp: holiday, foods: HOLIDAY_FOODS, ...(pieces ? { pieces: pieces.map(({ petId, id: pieceId }) => ({ petId, id: pieceId })) } : {}) } };
}
export const isMailLetter = id => mailLetterById(id) !== null;

export class MailError extends Error {
  constructor(code, status, message) { super(message); this.code = code; this.status = status; }
}

// The next welcome letter due today, or null. `delivered`: the owner's deliveries, any order.
export function dueWelcomeLetter(delivered, today) {
  const mine = delivered.filter(row => WELCOME_IDS.has(row.letterId));
  const next = WELCOME_SERIES.find(letter => !mine.some(row => row.letterId === letter.id));
  if (!next) return null;
  if (!mine.length) return next;
  const first = mine.find(row => row.letterId === WELCOME_SERIES[0].id)?.localDate ?? mine.map(row => row.localDate).sort()[0];
  if (daysBetween(first, today) < next.day) return null;
  if (mine.some(row => row.localDate >= today)) return null; // one a day
  return next;
}

// The avatar a letter gives: fixed by owner and letter, never one already owned.
export function mailAvatar(userId, letterId, tier, owned) {
  for (let t = tier; t >= 1; t--) {
    const pool = AVATAR_IDS.filter(id => avatarTier(id) === t && !owned.has(id));
    if (pool.length) return pool[Math.floor(stableFraction(`${userId}:${letterId}:avatar`) * pool.length) % pool.length];
  }
  return null;
}

const lockOwner = (tx, userId) => tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`mail:${userId}`}))::text AS "locked"`;
const localToday = async (tx, userId, now) => {
  const owner = await tx.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  if (!owner) throw new MailError("NOT_FOUND", 404, "Account not found");
  return localDateForInstant(now, normalizeIanaTimezone(owner.timezone) || "UTC");
};
const present = row => {
  const letter = mailLetterById(row.letterId);
  return { id: row.letterId, localDate: row.localDate, gift: letter?.gift ?? null, claimed: Boolean(row.claimedAt), granted: row.granted ?? null,
    ...(letter?.holiday ? { holiday: letter.holiday, year: letter.year } : {}) };
};
const rowsOf = (tx, userId) => tx.mailDelivery.findMany({ where: { userId }, orderBy: { deliveredAt: "asc" },
  select: { letterId: true, localDate: true, deliveredAt: true, claimedAt: true, granted: true } });

// Delivers what is due today, then lists the owner's personal letters (oldest first).
export async function deliverMail(prisma, { userId, now = new Date() }) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, userId);
    const today = await localToday(tx, userId, now);
    let rows = await rowsOf(tx, userId);
    const due = [dueWelcomeLetter(rows, today)?.id, ...holidaysOpen(today).map(open => holidayLetterId(open.holiday, open.year))]
      .filter(id => id && !rows.some(row => row.letterId === id));
    if (due.length) {
      await tx.mailDelivery.createMany({ data: due.map(letterId => ({ userId, letterId, localDate: today, deliveredAt: now })), skipDuplicates: true });
      rows = await rowsOf(tx, userId);
    }
    return rows.map(present);
  });
}

// Claims a delivered letter's gift. A repeat returns the first result with created: false.
export async function claimMailGift(prisma, { userId, letterId, now = new Date() }) {
  const letter = mailLetterById(letterId);
  if (!letter) throw new MailError("UNKNOWN_LETTER", 400, "Unsupported request");
  return prisma.$transaction(async tx => {
    await lockOwner(tx, userId);
    const row = await tx.mailDelivery.findUnique({ where: { userId_letterId: { userId, letterId } },
      select: { letterId: true, localDate: true, claimedAt: true, granted: true } });
    if (!row) throw new MailError("NOT_DELIVERED", 404, "Letter not found");
    if (row.claimedAt) return { created: false, letter: present(row) };
    const today = await localToday(tx, userId, now);
    const granted = { foods: [], avatar: null };
    let extraFoods = 0;
    if (letter.gift.stamp) granted.stamp = letter.gift.stamp;
    if (letter.gift.pieces) {
      const claimed = await tx.mailDelivery.findMany({ where: { userId, claimedAt: { not: null } }, select: { granted: true } });
      const owned = new Set(claimed.flatMap(item => item.granted?.pieces ?? []).map(piece => `${piece.petId}:${piece.id}`));
      granted.pieces = letter.gift.pieces.filter(piece => !owned.has(`${piece.petId}:${piece.id}`));
      if (!granted.pieces.length) extraFoods = FALLBACK_FOODS;
    }
    if (letter.gift.avatarTier) {
      const owned = new Set((await tx.avatarOwnership.findMany({ where: { userId }, select: { avatarId: true } })).map(item => item.avatarId));
      granted.avatar = mailAvatar(userId, letterId, letter.gift.avatarTier, owned);
      if (granted.avatar) await tx.avatarOwnership.createMany({ data: [{ userId, avatarId: granted.avatar, source: "MAIL", createdAt: now }], skipDuplicates: true });
    }
    const foods = (letter.gift.foods ?? (granted.avatar ? 0 : FALLBACK_FOODS)) + extraFoods;
    if (foods) granted.foods = await giveMailFood(tx, { userId, letterId, count: foods, localDate: today });
    const marked = await tx.mailDelivery.updateMany({ where: { userId, letterId, claimedAt: null }, data: { claimedAt: now, granted } });
    if (marked.count !== 1) throw new MailError("CONFLICT", 409, "This gift was already claimed");
    return { created: true, letter: present({ ...row, claimedAt: now, granted }) };
  });
}

export async function isUnclaimedGift(db, { userId, letterId }) {
  const row = await db.mailDelivery.findUnique({ where: { userId_letterId: { userId, letterId } }, select: { claimedAt: true } });
  return row ? !row.claimedAt : null; // null: not delivered to this owner
}
