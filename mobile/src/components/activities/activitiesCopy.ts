import type { AppLocale } from '../../services/locale';
import { minutesOf } from '../../services/timetableTimes';

export const ACTIVITIES_COPY = {
  en: { dock: 'Activities', fresh: ', something new', title: 'Activities', intro: 'Small ways to rest, whenever you like.', close: 'Close',
    timetable: 'Class timetable', timetableNone: 'She will tell you when class is over', next: (when: string) => `Next: ${when}`, noNext: 'No more classes this week',
    tea: 'Tea with {fairy}', teaNote: 'Tea, coffee and juice: 36 recipes to find' },
  'zh-Hans': { dock: '活动', fresh: '，有新东西', title: '活动', intro: '想歇一会儿的时候，就来这里。', close: '关闭',
    timetable: '课程表', timetableNone: '下课的时候，她来叫你', next: (when: string) => `下一节：${when}`, noNext: '这周没有课了',
    tea: '和小花仙 {fairy} 喝茶', teaNote: '茶、咖啡、果汁，解锁 36 款食谱' },
};

export const TIMETABLE_COPY = {
  en: { title: 'Class timetable', intro: 'Tap the week to put a class there, and drag its lower edge to make it longer.', giftNote: '{fairy} has a small gift for your first one.', privateNote: 'Only you can see it.',
    gridDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], lasts: 'How long', lastsHint: 'Drag to change', until: (time: string) => `until ${time}`, longer: 'Drag to make it longer or shorter', length: (minutes: number) => minutes < 60 ? `${minutes} min` : minutes % 60 === 30 ? `${Math.floor(minutes / 60)}.5 h` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60}` : ''}`, settingsRow: 'Reminder and term',
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], longDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    today: 'Today', tomorrow: 'Tomorrow', add: 'Add a class', edit: 'Edit class', aClass: 'Class', close: 'Close', back: 'Back',
    name: 'Class name (optional)', on: 'On which days', from: 'Starts', to: 'Ends', hour: 'Hour', minute: 'Minute', save: 'Save', remove: 'Remove this class', removeSure: 'Tap again to remove it',
    noDay: 'Choose at least one day.', order: 'A class ends after it starts.', full: 'That is 30 classes, as many as fit.',
    term: 'End of term', termNone: 'Not set', termWeeks: (weeks: number, date: string) => weeks ? `${weeks} ${weeks === 1 ? 'week' : 'weeks'} left, until ${date}` : `Ended ${date}`, fewer: 'One week less', more: 'One week more',
    remind: 'Tell me when class is over', remindOn: 'A quiet message after your last class in a row', remindOff: 'Off on this device', remindWeb: 'These come in the phone app',
    remindUpdate: 'Comes with the next version of the app', remindBlocked: 'Notifications are off for PetalPal in your phone’s settings', settings: 'Open settings',
    failed: 'Could not save it. Please try again.', loadFailed: 'Could not open the timetable.', again: 'Try again',
    gift: 'Thank you for telling me', giftKept: 'It is in your Collection, with the keepsakes.', giftClose: 'Lovely' },
  'zh-Hans': { title: '课程表', intro: '点一下格子放进一节课，拖它的下边就能拉长。', giftNote: '放好第一节课，小花仙 {fairy} 有一件小礼物给你。', privateNote: '只有你自己看得到。',
    gridDays: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'], lasts: '上多久', lastsHint: '左右拖一拖', until: (time: string) => `到 ${time}`, longer: '上下拖，改上课时长', length: (minutes: number) => minutes < 60 ? `${minutes} 分钟` : minutes % 60 === 30 ? `${Math.floor(minutes / 60)}.5 小时` : `${Math.floor(minutes / 60)} 小时${minutes % 60 ? ` ${minutes % 60} 分` : ''}`, settingsRow: '提醒和学期',
    days: ['一', '二', '三', '四', '五', '六', '日'], longDays: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
    today: '今天', tomorrow: '明天', add: '加一节课', edit: '改这节课', aClass: '上课', close: '关闭', back: '返回',
    name: '课名（可以不填）', on: '星期几上', from: '上课', to: '下课', hour: '点', minute: '分', save: '保存', remove: '删掉这节课', removeSure: '再点一下就删掉',
    noDay: '至少选一天。', order: '下课要比上课晚。', full: '已经有 30 节课，放满了。',
    term: '学期结束', termNone: '不设', termWeeks: (weeks: number, date: string) => weeks ? `还有 ${weeks} 周，到 ${date}` : `${date} 已经结束`, fewer: '少一周', more: '多一周',
    remind: '下课提醒我', remindOn: '连着的课，上完最后一节才提醒，不响铃', remindOff: '这台设备上没有打开', remindWeb: '手机 App 里才有提醒',
    remindUpdate: '下一个版本的 App 就有了', remindBlocked: '手机设置里关掉了 PetalPal 的通知', settings: '去设置',
    failed: '没有保存成功，再试一次吧。', loadFailed: '课程表没有打开。', again: '再试一次',
    gift: '谢谢你告诉我', giftKept: '已经放进「收藏」的信物里了。', giftClose: '真好看' },
};

export type TimetableCopy = (typeof TIMETABLE_COPY)['en'];

/** 8:50 AM in English, 8:50 in Chinese. */
export function clock(time: string, locale: AppLocale) {
  const minutes = minutesOf(time), hour = Math.floor(minutes / 60), rest = String(minutes % 60).padStart(2, '0');
  return locale === 'en' ? `${hour % 12 || 12}:${rest} ${hour < 12 ? 'AM' : 'PM'}` : `${hour}:${rest}`;
}
export const hourLabel = (hour: number, locale: AppLocale) => (locale === 'en' ? `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}` : String(hour));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function shortDate(date: string, locale: AppLocale) {
  const [, month, day] = date.split('-').map(Number);
  return locale === 'en' ? `${MONTHS[month - 1]} ${day}` : `${month}月${day}日`;
}
