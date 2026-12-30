import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';

const require = createRequire(import.meta.url), ts = require('typescript');
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
// Runs one TypeScript module with the given imports.
function load(path, imports = {}) {
  const module = { exports: {} };
  const { outputText } = ts.transpileModule(read(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } });
  vm.runInThisContext(`(function(exports, require, module) {${outputText}\n})`, { filename: path })(module.exports, name => {
    if (name in imports) return imports[name];
    throw new Error(`Unexpected import ${name} in ${path}`);
  }, module);
  return module.exports;
}
const times = load('src/services/timetableTimes.ts'), words = load('src/services/classReminderWords.ts');
const course = (id, days, start, end) => ({ id, name: '', days, start, end });
// Monday 4 January 2027: 10:00–10:50 and 11:00–11:50 run together, 14:00–15:20 stands alone.
const week = { endsOn: null, classes: [course('a', [1, 3], '10:00', '10:50'), course('b', [1], '11:00', '11:50'), course('c', [1, 7], '14:00', '15:20')] };
const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute);
const shown = date => `${times.dateKey(date)} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

test('classes that follow each other are one stretch; she speaks up after the last', () => {
  assert.deepEqual(times.breaksOn(week.classes, 1).map(times.timeOf), ['11:50', '15:20']);
  assert.deepEqual(times.breaksOn(week.classes, 2), []);
  // A long class around a short one ends when the long one does.
  assert.deepEqual(times.breaksOn([course('a', [1], '09:00', '12:00'), course('b', [1], '10:00', '10:30')], 1).map(times.timeOf), ['12:00']);
});

test('reminders: two weeks ahead, never in the past, none after the last day of term, and few enough for iOS', () => {
  const next = times.reminderTimes(week, at(4, 12));
  assert.deepEqual(next.slice(0, 4).map(shown), ['2027-01-04 15:22', '2027-01-06 10:52', '2027-01-10 15:22', '2027-01-11 11:52']);
  assert.ok(next.at(-1) < at(18, 0));
  assert.deepEqual(times.reminderTimes({ ...week, endsOn: '2027-01-06' }, at(4, 12)).map(shown), ['2027-01-04 15:22', '2027-01-06 10:52'], 'the last day counts');
  assert.deepEqual(times.reminderTimes({ ...week, endsOn: '2027-01-03' }, at(4, 12)), []);
  const busy = { endsOn: null, classes: Array.from({ length: 8 }, (_, n) => course(`c${n}`, [1, 2, 3, 4, 5, 6, 7], `${String(8 + n).padStart(2, '0')}:00`, `${String(8 + n).padStart(2, '0')}:30`)) };
  assert.equal(times.reminderTimes(busy, at(4, 0)).length, times.REMIND_MOST); assert.ok(times.REMIND_MOST <= 64);
});

test('a class stays at its clock time across a clock change', () => {
  const before = process.env.TZ;
  try {
    for (const [zone, from] of [['America/Toronto', new Date(2027, 2, 12, 8)], ['Asia/Shanghai', new Date(2027, 2, 12, 8)]]) {
      process.env.TZ = zone;
      const found = times.reminderTimes({ endsOn: null, classes: [course('a', [1, 5], '10:00', '10:50')] }, new Date(from));
      assert.ok(found.length >= 3); for (const date of found) assert.equal(shown(date).slice(11), '10:52', zone);
    }
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; }
});

test('just out of class: for three quarters of an hour, but not between two classes or in one', () => {
  const over = date => { const end = times.justFinished(week, date); return end && shown(end).slice(11); };
  assert.equal(over(at(4, 10, 55)), null, 'the next one starts in five minutes');
  assert.equal(over(at(4, 11, 50)), '11:50'); assert.equal(over(at(4, 12, 35)), '11:50'); assert.equal(over(at(4, 12, 36)), null);
  assert.equal(over(at(4, 14, 10)), null, 'in class'); assert.equal(over(at(5, 11, 55)), null, 'no class that day');
  assert.equal(times.justFinished({ ...week, endsOn: '2027-01-03' }, at(4, 11, 55)), null);
});

test('the next class and the weeks left of term', () => {
  assert.deepEqual([times.nextClass(week, at(4, 10)).item.id, times.nextClass(week, at(4, 10)).ahead], ['b', 0]);
  assert.equal(times.nextClass(week, at(4, 16)).ahead, 2); assert.equal(times.nextClass({ ...week, endsOn: '2027-01-05' }, at(4, 16)), null);
  assert.equal(times.nextClass({ endsOn: null, classes: [course('a', [1], '10:00', '10:50')] }, at(4, 16)).ahead, 7);
  for (const now of [at(4, 0), at(7, 23, 59), at(10, 12), new Date(2027, 2, 11)]) for (const weeks of [1, 2, 16, 30]) {
    const end = times.endOfWeeks(now, weeks); assert.equal(times.weeksLeft(now, end), weeks, `${end} is ${weeks} weeks from ${now}`);
  }
  assert.equal(times.weeksLeft(at(4, 0), '2027-01-03'), 0);
});

// The phone's notifications, faked; `built` is whether the store build has them.
function phone({ built = true, granted = false, says = true } = {}) {
  const store = new Map(), log = { scheduled: new Map(), asked: 0, loaded: 0, channel: null };
  const api = {
    IosAuthorizationStatus: { PROVISIONAL: 3 }, AndroidImportance: { DEFAULT: 3 }, SchedulableTriggerInputTypes: { DATE: 'date' },
    getPermissionsAsync: async () => ({ granted, canAskAgain: !log.asked }),
    requestPermissionsAsync: async options => { log.asked++; log.options = options; granted = says; return { granted, canAskAgain: false }; },
    setNotificationChannelAsync: async (id, channel) => { log.channel = { id, ...channel }; },
    cancelAllScheduledNotificationsAsync: async () => { log.scheduled.clear(); log.cancelled = (log.cancelled ?? 0) + 1; },
    scheduleNotificationAsync: async request => { log.scheduled.set(request.identifier, request); }
  };
  const module = load('src/services/classReminders.native.ts', {
    '@react-native-async-storage/async-storage': { __esModule: true, default: { getItem: async key => store.get(key) ?? null, setItem: async (key, value) => { store.set(key, value); }, removeItem: async key => { store.delete(key); } } },
    expo: { requireOptionalNativeModule: name => (built && name === 'ExpoNotificationScheduler' ? {} : null) }, 'react-native': { Platform: { OS: 'android' } },
    './classReminders': {}, './classReminderWords': words, './timetableTimes': times,
    get 'expo-notifications'() { log.loaded++; if (!built) throw new Error("Cannot find native module 'ExpoPushTokenManager'"); return api; }
  });
  return { ...module, log, deny: () => { granted = false; } };
}
const voice = { locale: 'zh-Hans', fairy: 'PPL' }, daily = { endsOn: null, classes: [course('a', [1, 2, 3, 4, 5, 6, 7], '10:00', '10:50')] };

test('a store build without notifications (1.0.2) never loads them and nothing breaks', async () => {
  const old = phone({ built: false });
  assert.equal(await old.reminderState('me'), 'unavailable'); assert.equal(await old.turnRemindersOn('me', voice), 'unavailable');
  await old.layOutReminders('me', daily, voice); await old.clearReminders(); await old.turnRemindersOff('me');
  assert.equal(old.log.loaded, 0);
  for (const file of ['src/components/activities/TimetableSheet.tsx', 'src/components/garden/ClassBreakCard.tsx', 'src/services/useClassReminders.ts', 'src/services/classReminders.ts'])
    assert.doesNotMatch(read(file), /from 'expo-notifications'/, file);
  assert.doesNotMatch(read('src/services/classReminders.native.ts'), /^import[^;]*'expo-notifications'/m);
});

test('permission is asked only when reminders are turned on; then they are laid out once, and cleared on sign-out', async () => {
  const mine = phone();
  await mine.layOutReminders('me', daily, voice);
  assert.equal(mine.log.asked, 0); assert.equal(mine.log.scheduled.size, 0); assert.equal(await mine.reminderState('me'), 'off');
  assert.equal(await mine.turnRemindersOn('me', voice), 'on'); assert.equal(mine.log.asked, 1); assert.equal(mine.log.channel.sound, null);
  await Promise.all([mine.layOutReminders('me', daily, voice), mine.layOutReminders('me', daily, voice)]);
  assert.ok(mine.log.scheduled.size >= 13 && mine.log.scheduled.size <= 14);
  const cancelled = mine.log.cancelled; await mine.layOutReminders('me', daily, voice); assert.equal(mine.log.cancelled, cancelled, 'the same plan is left alone');
  const [first] = mine.log.scheduled.values();
  assert.equal(first.content.title, '下课啦，来花园歇一会儿'); assert.equal(first.trigger.channelId, mine.log.channel.id); assert.ok(first.trigger.date > new Date());
  await mine.layOutReminders('someone-else', daily, voice); assert.equal(mine.log.scheduled.size, 0, 'another account has not asked for any');
  await mine.layOutReminders('me', daily, voice); assert.ok(mine.log.scheduled.size); await mine.clearReminders(); assert.equal(mine.log.scheduled.size, 0);
  await mine.layOutReminders('me', daily, voice); assert.ok(mine.log.scheduled.size, 'signed in again they are back');
  await mine.turnRemindersOff('me'); await mine.layOutReminders('me', daily, voice); assert.equal(mine.log.scheduled.size, 0);
});

test('refused, or switched off later in the phone’s settings: it says so and nothing is laid out', async () => {
  const no = phone({ says: false }); assert.equal(await no.turnRemindersOn('me', voice), 'blocked'); assert.equal(await no.reminderState('me'), 'blocked');
  const later = phone(); await later.turnRemindersOn('me', voice); await later.layOutReminders('me', daily, voice); later.deny();
  assert.equal(await later.reminderState('me'), 'blocked'); await later.layOutReminders('me', daily, voice); assert.equal(later.log.scheduled.size, 0);
});

test('the words invite, in both languages, name her, and never show a class name', () => {
  for (const locale of ['en', 'zh-Hans']) for (let index = 0; index < 8; index++) {
    const { title, body } = words.reminderWords(at(4 + index, 11), index, locale, 'Lily'); assert.ok(title && body); assert.doesNotMatch(body, /\{/); assert.doesNotMatch(title + body, /miss|streak|别忘|快来|!|！/);
  }
  assert.equal(Object.keys(words.REMINDER_WORDS.en.lines).length, words.REMINDER_WORDS['zh-Hans'].lines.length);
});

test('no gift hangs on allowing notifications, and nothing is ever pushed', () => {
  const server = readFileSync(new URL('../../lib/class-timetable.js', import.meta.url), 'utf8'), service = read('src/services/timetable.ts');
  assert.doesNotMatch(service + server.replace(/\/\/.*$/gm, ''), /notif|remind|permission/i);
  assert.doesNotMatch(read('src/services/classReminders.native.ts'), /PushToken|registerFor/);
  const plugins = JSON.parse(read('app.json')).expo.plugins, names = plugins.map(item => (Array.isArray(item) ? item[0] : item));
  assert.ok(names.indexOf('./plugins/withLocalNotificationsOnly') >= 0 && names.indexOf('./plugins/withLocalNotificationsOnly') < names.indexOf('expo-notifications'));
  assert.ok(existsSync(new URL(`../${plugins.find(item => item[0] === 'expo-notifications')[1].icon}`, import.meta.url)));
});

test('her name is filled into every line of the copy, and its lists stay lists', () => {
  const { withFairyName } = load('src/services/fairyName.ts', { react: {}, './api': {} });
  const copy = withFairyName({ intro: '小花仙 {fairy}', days: ['一', '{fairy}'], count: n => n }, 'Lily');
  assert.equal(copy.intro, '小花仙 Lily'); assert.ok(Array.isArray(copy.days)); assert.deepEqual(copy.days, ['一', 'Lily']); assert.equal(copy.count(2), 2);
});
test('the week shows Monday to Friday, 8 to 21, and more only for classes outside of that', () => {
  const { daysShown, hoursShown } = times;
  const item = (days, start, end) => ({ id: 'a', name: '', days, start, end });
  assert.deepEqual(daysShown([]), [1, 2, 3, 4, 5]); assert.deepEqual(hoursShown([]), [8, 21]);
  assert.equal(daysShown([item([2, 7], '09:00', '10:00')]).length, 7);
  assert.deepEqual(hoursShown([item([1], '07:30', '08:20'), item([1], '20:00', '21:50')]), [7, 22]);
});
test('overlapping classes stand side by side, others keep the full width', () => {
  const item = (id, start, end) => ({ id, name: '', days: [1], start, end });
  const lanes = times.lanesOn([item('a', '09:00', '10:30'), item('b', '10:00', '11:00'), item('c', '10:30', '11:30'), item('d', '12:00', '13:00')], 1).map(({ item: { id }, lane, lanes: of }) => [id, lane, of]);
  assert.deepEqual(lanes, [['a', 0, 2], ['b', 1, 2], ['c', 0, 2], ['d', 0, 1]]);
});
test('a tapped half hour becomes a class of the usual length, never past midnight', () => {
  assert.deepEqual(times.classAt('x', 1, '09:00'), { id: 'x', name: '', days: [1], start: '09:00', end: '10:00' });
  // The next one is as long as most of them are: a long lab does not count for more than the lectures.
  assert.equal(times.usualLength([]), 60);
  assert.equal(times.usualLength([course('a', [1, 3, 5], '10:00', '10:50'), course('b', [2, 4], '14:00', '15:20'), course('c', [2], '18:00', '20:50')]), 50);
  assert.equal(times.usualLength([course('a', [1], '10:00', '11:00'), course('b', [2], '14:00', '15:30')]), 90);
  assert.equal(times.classAt('x', 4, '09:30', 80).end, '10:50'); assert.equal(times.classAt('x', 2, '23:30').end, '23:55');
});

test('a drag sets how long a class is: in steps of ten minutes, never too short and never past midnight', () => {
  const item = course('a', [1], '10:00', '11:00'), end = minutes => times.lasting(item, minutes).end;
  assert.equal(end(90), '11:30'); assert.equal(end(83), '11:20'); assert.equal(end(2), '10:30'); assert.equal(end(-50), '10:30'); assert.equal(end(5000), '23:55');
  assert.equal(times.lengthOf(times.lasting(item, 120)), 120); assert.equal(item.end, '11:00');
});
