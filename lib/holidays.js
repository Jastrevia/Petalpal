// The holidays the Mailbox sends a letter for (lib/mail-letters.js), on the account's local day
// (User.timezone, see time.md). No calendar service: the dates are built in. The Chinese festivals
// follow the lunar calendar, so their dates are listed year by year (Hong Kong Observatory
// Gregorian-lunar tables, UTC+8, the same table as the Silktail Fox's holidays on release/1.0.1,
// checked 2026-11-23); extend it before 2036. The fixed-date ones need no table.
import { daysBetween } from "./fairy-closeness.js";

export const HOLIDAY_IDS = Object.freeze(["new-year", "valentines", "spring-festival", "lantern", "dragon-boat", "qixi", "mid-autumn", "christmas"]);
const FIXED = Object.freeze({ "new-year": "01-01", valentines: "02-14", christmas: "12-25" });
export const LUNAR_HOLIDAYS = Object.freeze({
  "spring-festival": Object.freeze(["2026-02-17", "2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03", "2031-01-23", "2032-02-11", "2033-01-31", "2034-02-19", "2035-02-08"]),
  lantern: Object.freeze(["2026-03-03", "2027-02-20", "2028-02-09", "2029-02-27", "2030-02-17", "2031-02-06", "2032-02-25", "2033-02-14", "2034-03-05", "2035-02-22"]),
  "dragon-boat": Object.freeze(["2026-06-19", "2027-06-09", "2028-05-28", "2029-06-16", "2030-06-05", "2031-06-24", "2032-06-12", "2033-06-01", "2034-06-20", "2035-06-10"]),
  qixi: Object.freeze(["2026-08-19", "2027-08-08", "2028-08-26", "2029-08-16", "2030-08-05", "2031-08-24", "2032-08-12", "2033-08-01", "2034-08-20", "2035-08-10"]),
  "mid-autumn": Object.freeze(["2026-09-25", "2027-09-15", "2028-10-03", "2029-09-22", "2030-09-12", "2031-10-01", "2032-09-19", "2033-09-08", "2034-09-27", "2035-09-16"])
});

// A holiday letter can still arrive this many local days from the holiday itself (the day included),
// so an owner who comes back a few days late still finds it.
export const HOLIDAY_WINDOW_DAYS = 7;

// The holiday's date in `year` (YYYY-MM-DD), or null when the table has no such year.
export function holidayDate(holiday, year) {
  if (FIXED[holiday]) return `${year}-${FIXED[holiday]}`;
  return LUNAR_HOLIDAYS[holiday]?.find(date => date.startsWith(`${year}-`)) ?? null;
}

// The holidays whose letter window holds `today`: [{ holiday, year, date }], in calendar order.
export function holidaysOpen(today) {
  const year = Number(today.slice(0, 4)), open = [];
  for (const y of [year - 1, year]) for (const holiday of HOLIDAY_IDS) {
    const date = holidayDate(holiday, y);
    if (!date) continue;
    const since = daysBetween(date, today);
    if (since >= 0 && since < HOLIDAY_WINDOW_DAYS) open.push({ holiday, year: y, date });
  }
  return open.sort((a, b) => a.date.localeCompare(b.date));
}
