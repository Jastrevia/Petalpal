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
// for Valentine's Day, the Spring Festival, Mid-Autumn and Christmas, a holiday piece for each dog. The stamps and
// pieces are not stored apart: they are what the owner's claimed holiday letters granted (the app's
// Holiday album lists them). A piece is given once: a later year's letter gives treats in its place.
// A piece can be worn once its dressed animation is painted (lib/garden-pets.js HOLIDAY_WEAR);
// until then it is kept in the album.
// Small tasks (owner, 2026-12-24): Valentine's Day, the Spring Festival's, Mid-Autumn's and Christmas's pieces are
// earned. Opening the letter gives its stamp and treats at once; the pieces come once any
// HOLIDAY_TASKS_NEEDED of the four HOLIDAY_TASKS were done in the holiday's week (its local day and the
// six after it), on any days and in any order, and can be fetched any time later. Nothing new is stored
// for the tasks: they are read from what the owner did. Only Christmas 2026 asked for nothing.
// Companion letters: one when the account has been around 30, 100 and 365 days (counted in local
// days from the account's creation, User.timezone), delivered on a visit within 30 days of that day
// and only if no later one came already. Each carries the owner's own numbers at delivery: days,
// flowers grown, events written (`content`).
// Come-back letter: when a visit comes 7 or more local days after the previous one (User.
// mailCheckedOn, which every delivery check moves to today), at most once in 30 days.
// Beta thank-you letter: once, to an account that redeemed a code of the October beta batch
// (lib/redeem-codes.js); claiming it marks that redemption granted.
// Update letter: what a new app version brought, with a mix of gifts (a Bloom avatar, one of PPL's rare
// keepsakes the owner has not collected yet, a few treats; never treats alone: owner, 2026-12-28), once, to accounts made before that
// version came out (`accountsBefore`), from the day after they joined and until `lastDay` (local dates).
// The app shows the same news on a card the first time it opens with the letter still unread
// (mobile/src/components/garden/UpdateNotice.tsx). An app too old to know the letter hides it, and it is
// waiting there after the update. Only the newest letter in the list is ever sent, so they never pile up.
// Staff letters: written from the staff page about one feedback item (at most one letter each),
// "sorry" (a bug we fixed) or "thanks" (an idea or report that helped), with a short note from the
// team and a gift picked from STAFF_GIFTS. Their template, note and gift live in `content`.
// A keepsake gift is a FairyKeepsakeGrant without a check-in, so the keepsake book, the calendar and the
// decorations count it like any other; with every one of its rarity collected, more treats come instead.
// Every grant is keyed by the letter, so retries and races give it once. The letter text lives in
// the app (mobile/src/components/mailbox/mailLetters.ts); the server owns who gets what.
import { AVATAR_IDS, avatarTier } from "./avatars.js";
import { addLocalDays, localDateForInstant, localMidnightToUtc, normalizeIanaTimezone } from "./ai-periods.js";
import { daysBetween } from "./fairy-closeness.js";
import { stableFraction } from "./fairy-runtime.js";
import { KEEPSAKES_BY_ID, keepsakesOf } from "./fairy-keepsakes.js";
import { giveMailFood } from "./garden-pets.js";
import { LAMBS_YEAR, LAMB_GIFTS, giveLamb } from "./year-lambs.js";
import { HOLIDAY_IDS, HOLIDAY_WINDOW_DAYS, holidayDate, holidaysOpen } from "./holidays.js";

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
// The holiday pieces, by the holiday whose letter gives them (one per dog, in its own
// slot). Both dogs get the same kind of piece, so they match (owner, 2026-12-24): a rose garland, a red
// cape, a mooncake hair clip, a Christmas pendant.
export const HOLIDAY_PIECES = Object.freeze({
  valentines: Object.freeze([Object.freeze({ petId: "puppy", id: "rose-garland", row: "collar" }), Object.freeze({ petId: "maltese", id: "rose-garland", row: "collar" })]),
  "spring-festival": Object.freeze([Object.freeze({ petId: "puppy", id: "spring-cape", row: "collar" }), Object.freeze({ petId: "maltese", id: "spring-cape", row: "collar" })]),
  "mid-autumn": Object.freeze([Object.freeze({ petId: "puppy", id: "mooncake-clip", row: "hat" }), Object.freeze({ petId: "maltese", id: "mooncake-clip", row: "hat" })]),
  christmas: Object.freeze([Object.freeze({ petId: "puppy", id: "holly-wreath", row: "collar" }), Object.freeze({ petId: "maltese", id: "christmas-bell", row: "pendant" })])
});
export const HOLIDAY_TASKS = Object.freeze(["check-in", "feed", "journal", "event"]);
export const HOLIDAY_TASKS_NEEDED = 3;
// Christmas 2026 gave its pieces for nothing, and its letters say so; from 2027 they are earned like the others (owner, 2026-12-29).
const givesPiecesFreely = (holiday, year) => holiday === "christmas" && year <= 2026;
// The 2027 New Year's and Spring Festival letters each bring a Year of the Goat lamb (lib/year-lambs.js).
const givesLamb = (holiday, year) => year === LAMBS_YEAR && LAMB_GIFTS.some(gift => gift.id === holiday);
export const holidayLetterId = (holiday, year) => `mail-holiday-${holiday}-${year}`;
const HOLIDAY_LETTER = /^mail-holiday-([a-z-]+)-(\d{4})$/;

export const COMPANION_LETTERS = Object.freeze([
  Object.freeze({ id: "mail-companion-30", days: 30, gift: Object.freeze({ foods: 10 }) }),
  Object.freeze({ id: "mail-companion-100", days: 100, gift: Object.freeze({ avatarTier: 2, foods: 10 }) }),
  Object.freeze({ id: "mail-companion-365", days: 365, gift: Object.freeze({ avatarTier: 3, foods: 20 }) })
]);
export const COMPANION_WINDOW_DAYS = 30;
export const COME_BACK_AFTER_DAYS = 7;
export const COME_BACK_EVERY_DAYS = 30;
export const COME_BACK_GIFT = Object.freeze({ foods: 5 });
const COME_BACK_LETTER = /^mail-back-(\d{4}-\d{2}-\d{2})$/;
export const BETA_BATCH = "beta-gift-2026-10";
export const BETA_LETTER = Object.freeze({ id: `mail-beta-${BETA_BATCH}`, gift: Object.freeze({ avatarTier: 3, foods: 10 }) });
export const UPDATE_LETTERS = Object.freeze([
  Object.freeze({ id: "mail-update-1-0-2", accountsBefore: "2027-01-01T00:00:00.000Z", lastDay: "2027-03-31", gift: Object.freeze({ avatarTier: 2, keepsake: "RARE", foods: 5 }) })
]);
export const STAFF_TEMPLATES = Object.freeze(["sorry", "thanks"]);
export const STAFF_GIFTS = Object.freeze({
  "treats-5": Object.freeze({ foods: 5 }), "treats-10": Object.freeze({ foods: 10 }), "treats-20": Object.freeze({ foods: 20 }),
  "bloom-avatar": Object.freeze({ avatarTier: 2, foods: 5 })
});
export const STAFF_NOTE_CHARS = 300;
export const staffLetterId = feedbackId => `mail-staff-${feedbackId}`;
const STAFF_LETTER = /^mail-staff-([a-z0-9]{10,40})$/;

// The letter behind an id: a welcome, companion, come-back, beta, update or staff letter, or a holiday letter
// of a holiday and year the calendar knows; null for anything else. A staff letter's gift is its own
// (`content.gift`), so here it is null.
export function mailLetterById(id) {
  if (typeof id !== "string") return null;
  const fixed = WELCOME_SERIES.find(letter => letter.id === id) ?? COMPANION_LETTERS.find(letter => letter.id === id) ?? UPDATE_LETTERS.find(letter => letter.id === id) ?? (id === BETA_LETTER.id ? BETA_LETTER : null);
  if (fixed) return fixed;
  if (COME_BACK_LETTER.test(id)) return { id, gift: COME_BACK_GIFT };
  if (STAFF_LETTER.test(id)) return { id, staff: true, gift: null };
  const match = HOLIDAY_LETTER.exec(id);
  if (!match || !HOLIDAY_IDS.includes(match[1]) || !holidayDate(match[1], Number(match[2]))) return null;
  const holiday = match[1], pieces = HOLIDAY_PIECES[holiday];
  return { id, holiday, year: Number(match[2]), ...(pieces && !givesPiecesFreely(holiday, Number(match[2])) ? { earned: true } : {}), gift: { stamp: holiday, foods: HOLIDAY_FOODS, ...(pieces ? { pieces: pieces.map(({ petId, id: pieceId }) => ({ petId, id: pieceId })) } : {}),
    ...(givesLamb(holiday, Number(match[2])) ? { lamb: true } : {}) } };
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

// The keepsake a letter gives: fixed by owner and letter, never one already collected.
export function mailKeepsake(userId, letterId, rarity, owned) {
  const pool = keepsakesOf(rarity).filter(keepsake => !owned.has(keepsake.id));
  return pool[Math.floor(stableFraction(`${userId}:${letterId}:keepsake`) * pool.length) % pool.length]?.id ?? null;
}
// One keepsake grant per owner, day and reason (the table's unique key): each letter is a reason of its own.
const keepsakeReason = letterId => letterId.replace(/^mail-/, "").toUpperCase().slice(0, 16);

const lockOwner = (tx, userId) => tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`mail:${userId}`}))::text AS "locked"`;
const localClock = async (tx, userId, now) => {
  const owner = await tx.user.findUnique({ where: { id: userId }, select: { timezone: true } });
  if (!owner) throw new MailError("NOT_FOUND", 404, "Account not found");
  const zone = normalizeIanaTimezone(owner.timezone) || "UTC";
  return { zone, today: localDateForInstant(now, zone) };
};
const localToday = async (tx, userId, now) => (await localClock(tx, userId, now)).today;
const giftOf = row => {
  const letter = mailLetterById(row.letterId);
  return letter?.staff ? row.content?.gift ?? null : letter?.gift ?? null;
};
const present = row => {
  const letter = mailLetterById(row.letterId);
  const { gift: _gift, ...details } = row.content ?? {};
  // The keepsake a claimed letter gave, with her words for it in both languages (the app picks one).
  const kept = KEEPSAKES_BY_ID.get(row.granted?.keepsake);
  return { id: row.letterId, localDate: row.localDate, gift: giftOf(row), claimed: Boolean(row.claimedAt), granted: row.granted ?? null,
    ...(letter?.holiday ? { holiday: letter.holiday, year: letter.year } : {}), ...(Object.keys(details).length ? { details } : {}),
    ...(kept ? { keepsake: { id: kept.id, name: kept.name, note: kept.note } } : {}) };
};
const pieceKey = piece => `${piece.petId}:${piece.id}`;
const ownedPieces = rows => new Set(rows.flatMap(row => row.granted?.pieces ?? []).map(pieceKey));
const newPieces = (gift, rows) => { const owned = ownedPieces(rows); return (gift.pieces ?? []).filter(piece => !owned.has(pieceKey(piece))); };

// How far the owner is with a holiday letter's small tasks: which were done in the holiday's week, how
// many are needed, the week's last local day, and whether there is still time.
export async function holidayTasks(db, { userId, letter, today, zone }) {
  const from = holidayDate(letter.holiday, letter.year), until = addLocalDays(from, HOLIDAY_WINDOW_DAYS - 1);
  const localDate = { gte: from, lte: until };
  const did = await Promise.all([
    db.fairyCheckIn.findFirst({ where: { userId, localDate }, select: { id: true } }),
    db.gardenPetFood.findFirst({ where: { userId, reason: "FEED", localDate }, select: { id: true } }),
    // A journal page keeps no local date of its own: the week runs from local midnight to local midnight.
    db.journal.findFirst({ where: { userId, createdAt: { gte: localMidnightToUtc(from, zone), lt: localMidnightToUtc(addLocalDays(until, 1), zone) } }, select: { id: true } }),
    db.event.findFirst({ where: { ownerId: userId, localDate }, select: { id: true } })
  ]);
  return { done: HOLIDAY_TASKS.filter((_, index) => did[index]), needed: HOLIDAY_TASKS_NEEDED, until, open: today <= until };
}
// A letter whose pieces are still to be earned: not given yet, and not already owned from an earlier year.
const piecesWaiting = (row, rows) => {
  const letter = mailLetterById(row.letterId);
  return Boolean(letter?.earned && !row.granted?.pieces?.length && newPieces(letter.gift, rows).length);
};
async function presentAll(db, userId, rows, clock) {
  return Promise.all(rows.map(async row => (piecesWaiting(row, rows)
    ? { ...present(row), tasks: await holidayTasks(db, { userId, letter: mailLetterById(row.letterId), ...clock }) } : present(row))));
}
const rowsOf = (tx, userId) => tx.mailDelivery.findMany({ where: { userId }, orderBy: { deliveredAt: "asc" },
  select: { letterId: true, localDate: true, deliveredAt: true, claimedAt: true, granted: true, content: true } });

// The companion letter due today, or null: the latest milestone reached, if today is within its
// window and neither it nor a later one was delivered. `created`: the account's local creation date.
export function dueCompanionLetter(delivered, created, today) {
  const days = daysBetween(created, today);
  const reached = COMPANION_LETTERS.filter(letter => days >= letter.days).at(-1);
  if (!reached || days - reached.days >= COMPANION_WINDOW_DAYS) return null;
  const sent = COMPANION_LETTERS.findIndex(letter => delivered.some(row => row.letterId === letter.id));
  if (sent >= COMPANION_LETTERS.indexOf(reached)) return null;
  return reached;
}

// The come-back letter due today, or null. `lastCheck`: the local date of the previous visit.
export function dueComeBackLetter(delivered, lastCheck, today) {
  if (!lastCheck || daysBetween(lastCheck, today) < COME_BACK_AFTER_DAYS) return null;
  const last = delivered.map(row => COME_BACK_LETTER.exec(row.letterId)?.[1]).filter(Boolean).sort().at(-1);
  if (last && daysBetween(last, today) < COME_BACK_EVERY_DAYS) return null;
  return `mail-back-${today}`;
}

// The newest update letter, if this account was there before that version, or null. `created`: the
// account's local creation date; the first day belongs to the welcome letter.
export function dueUpdateLetter(delivered, createdAt, created, today) {
  const letter = UPDATE_LETTERS.at(-1);
  if (!letter || !createdAt || new Date(createdAt) >= new Date(letter.accountsBefore)) return null;
  if (today <= created || today > letter.lastDay || delivered.some(row => row.letterId === letter.id)) return null;
  return letter;
}

// Delivers what is due today, then lists the owner's personal letters (oldest first).
export async function deliverMail(prisma, { userId, now = new Date() }) {
  return prisma.$transaction(async tx => {
    await lockOwner(tx, userId);
    const owner = await tx.user.findUnique({ where: { id: userId }, select: { timezone: true, createdAt: true, mailCheckedOn: true } });
    if (!owner) throw new MailError("NOT_FOUND", 404, "Account not found");
    const zone = normalizeIanaTimezone(owner.timezone) || "UTC";
    const today = localDateForInstant(now, zone);
    let rows = await rowsOf(tx, userId);
    const created = owner.createdAt ? localDateForInstant(owner.createdAt, zone) : null;
    const companion = created ? dueCompanionLetter(rows, created, today) : null;
    const update = created ? dueUpdateLetter(rows, owner.createdAt, created, today) : null;
    const beta = !rows.some(row => row.letterId === BETA_LETTER.id)
      && await tx.redeemCodeClaim.findFirst({ where: { userId, batch: BETA_BATCH }, select: { id: true } }) ? BETA_LETTER.id : null;
    const due = [dueWelcomeLetter(rows, today)?.id, ...holidaysOpen(today).map(open => holidayLetterId(open.holiday, open.year)),
      companion?.id, dueComeBackLetter(rows, owner.mailCheckedOn, today), beta, update?.id]
      .filter(id => id && !rows.some(row => row.letterId === id));
    if (owner.mailCheckedOn !== today) await tx.user.update({ where: { id: userId }, data: { mailCheckedOn: today } });
    if (due.length) {
      const content = companion && due.includes(companion.id) ? { [companion.id]: {
        days: companion.days,
        flowers: await tx.flower.count({ where: { userId } }),
        events: await tx.event.count({ where: { ownerId: userId } })
      } } : {};
      await tx.mailDelivery.createMany({ data: due.map(letterId => ({ userId, letterId, localDate: today, deliveredAt: now,
        ...(content[letterId] ? { content: content[letterId] } : {}) })), skipDuplicates: true });
      rows = await rowsOf(tx, userId);
    }
    return presentAll(tx, userId, rows, { today, zone });
  });
}

// Sends a staff letter about one feedback item to the person who sent it. Throws MailError:
// INVALID (template, gift or note), NOT_FOUND (no such feedback), ALREADY_SENT (one per item).
export async function sendStaffLetter(prisma, { feedbackId, body, now = new Date() }) {
  if (typeof feedbackId !== "string" || !/^[a-z0-9]{10,40}$/.test(feedbackId)) throw new MailError("NOT_FOUND", 404, "Feedback not found");
  const keys = Object.keys(body ?? {});
  if (!body || typeof body !== "object" || keys.some(key => !["template", "gift", "note"].includes(key))) throw new MailError("INVALID", 400, "Send template, gift and note");
  const { template, gift, note } = body;
  if (!STAFF_TEMPLATES.includes(template)) throw new MailError("INVALID", 400, "Choose sorry or thanks");
  if (!Object.hasOwn(STAFF_GIFTS, gift)) throw new MailError("INVALID", 400, "Choose a gift");
  if (note !== undefined && note !== null && typeof note !== "string") throw new MailError("INVALID", 400, "Invalid note");
  // Plain text only: no control characters but line breaks, at most STAFF_NOTE_CHARS characters.
  const text = typeof note === "string" ? note.normalize("NFC").replace(/\r\n?/g, "\n").trim() : "";
  if ([...text].length > STAFF_NOTE_CHARS || /[\u0000-\u0009\u000B-\u001F\u007F]/.test(text)) throw new MailError("INVALID", 400, `The note must be at most ${STAFF_NOTE_CHARS} characters`);
  return prisma.$transaction(async tx => {
    const item = await tx.appFeedback.findUnique({ where: { id: feedbackId }, select: { userId: true } });
    if (!item) throw new MailError("NOT_FOUND", 404, "Feedback not found");
    await lockOwner(tx, item.userId);
    const today = await localToday(tx, item.userId, now);
    const letterId = staffLetterId(feedbackId);
    const { count } = await tx.mailDelivery.createMany({ data: [{ userId: item.userId, letterId, localDate: today, deliveredAt: now,
      content: { template, gift: STAFF_GIFTS[gift], ...(text ? { note: text } : {}) } }], skipDuplicates: true });
    if (!count) throw new MailError("ALREADY_SENT", 409, "A letter about this feedback was already sent");
    return { letterId, sent: true };
  });
}

// What the staff page shows beside each feedback item: whether its letter went out and was opened.
export async function staffLetterStates(db, feedbackIds) {
  if (!feedbackIds.length) return {};
  const rows = await db.mailDelivery.findMany({ where: { letterId: { in: feedbackIds.map(staffLetterId) } },
    select: { letterId: true, claimedAt: true, content: true } });
  return Object.fromEntries(rows.map(row => [row.letterId.slice("mail-staff-".length),
    { template: row.content?.template ?? null, claimed: Boolean(row.claimedAt) }]));
}

// Claims a delivered letter's gift. A repeat returns the first result with created: false, except that a
// letter whose pieces are earned gives them on a later claim, once its tasks are done.
export async function claimMailGift(prisma, { userId, letterId, now = new Date() }) {
  const letter = mailLetterById(letterId);
  if (!letter) throw new MailError("UNKNOWN_LETTER", 400, "Unsupported request");
  return prisma.$transaction(async tx => {
    await lockOwner(tx, userId);
    const row = await tx.mailDelivery.findUnique({ where: { userId_letterId: { userId, letterId } },
      select: { letterId: true, localDate: true, claimedAt: true, granted: true, content: true } });
    if (!row) throw new MailError("NOT_DELIVERED", 404, "Letter not found");
    const gift = giftOf(row);
    if (!row.claimedAt && !gift) throw new MailError("NO_GIFT", 409, "This letter has no gift");
    if (row.claimedAt && !letter.earned) return { created: false, letter: present(row) };
    const clock = await localClock(tx, userId, now), { today } = clock;
    const claimed = gift.pieces ? await tx.mailDelivery.findMany({ where: { userId, claimedAt: { not: null } }, select: { granted: true } }) : [];
    const tasks = piecesWaiting(row, claimed) ? await holidayTasks(tx, { userId, letter, ...clock }) : null;
    const earned = !tasks || tasks.done.length >= tasks.needed;
    if (row.claimedAt) {
      if (!tasks || !earned) return { created: false, letter: { ...present(row), ...(tasks ? { tasks } : {}) } };
      const granted = { ...row.granted, pieces: newPieces(gift, claimed) };
      await tx.mailDelivery.updateMany({ where: { userId, letterId, claimedAt: row.claimedAt }, data: { granted } });
      return { created: true, letter: present({ ...row, granted }) };
    }
    const granted = { foods: [], avatar: null };
    let extraFoods = 0;
    if (gift.stamp) granted.stamp = gift.stamp;
    if (gift.lamb) granted.lamb = (await giveLamb(tx, { userId, source: letter.holiday, today, now })).lamb;
    if (gift.pieces) {
      const fresh = newPieces(gift, claimed);
      granted.pieces = earned ? fresh : [];
      if (!fresh.length) extraFoods = FALLBACK_FOODS;
    }
    if (gift.avatarTier) {
      const owned = new Set((await tx.avatarOwnership.findMany({ where: { userId }, select: { avatarId: true } })).map(item => item.avatarId));
      granted.avatar = mailAvatar(userId, letterId, gift.avatarTier, owned);
      if (granted.avatar) await tx.avatarOwnership.createMany({ data: [{ userId, avatarId: granted.avatar, source: "MAIL", createdAt: now }], skipDuplicates: true });
    }
    if (gift.keepsake) {
      const owned = new Set((await tx.fairyKeepsakeGrant.findMany({ where: { userId }, select: { keepsakeId: true } })).map(item => item.keepsakeId));
      granted.keepsake = mailKeepsake(userId, letterId, gift.keepsake, owned);
      if (granted.keepsake) await tx.fairyKeepsakeGrant.createMany({ data: [{ userId, keepsakeId: granted.keepsake, reason: keepsakeReason(letterId), localDate: today, createdAt: now }], skipDuplicates: true });
      else extraFoods += FALLBACK_FOODS;
    }
    // A gift of an avatar and treats gives the treats either way; an avatar alone falls back to treats.
    const foods = (gift.avatarTier && !granted.avatar ? Math.max(gift.foods ?? 0, FALLBACK_FOODS) : gift.foods ?? 0) + extraFoods;
    if (foods) granted.foods = await giveMailFood(tx, { userId, letterId, count: foods, localDate: today });
    const marked = await tx.mailDelivery.updateMany({ where: { userId, letterId, claimedAt: null }, data: { claimedAt: now, granted } });
    if (marked.count !== 1) throw new MailError("CONFLICT", 409, "This gift was already claimed");
    if (letter.id === BETA_LETTER.id) {
      await tx.redeemCodeClaim.updateMany({ where: { userId, batch: BETA_BATCH, rewardStatus: "pending" }, data: { rewardStatus: "granted", grantedAt: now } });
    }
    return { created: true, letter: { ...present({ ...row, claimedAt: now, granted }), ...(tasks && !earned ? { tasks } : {}) } };
  });
}

// Whether a letter still holds something: its gift, or pieces the owner earned or can still earn.
export async function isUnclaimedGift(db, { userId, letterId, now = new Date() }) {
  const row = await db.mailDelivery.findUnique({ where: { userId_letterId: { userId, letterId } }, select: { letterId: true, claimedAt: true, granted: true } });
  if (!row) return null; // not delivered to this owner
  if (!row.claimedAt) return true;
  const letter = mailLetterById(letterId);
  if (!letter?.earned || row.granted?.pieces?.length) return false;
  const claimed = await db.mailDelivery.findMany({ where: { userId, claimedAt: { not: null } }, select: { granted: true } });
  if (!piecesWaiting(row, claimed)) return false;
  const tasks = await holidayTasks(db, { userId, letter, ...await localClock(db, userId, now) });
  return tasks.open || tasks.done.length >= tasks.needed;
}
