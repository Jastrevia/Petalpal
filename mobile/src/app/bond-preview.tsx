import { Redirect, useLocalSearchParams } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import { OurBondPanel } from '@/components/bond/OurBondPanel';
import type { ClosenessSummary } from '@/services/fairyCloseness';

// Development only: Our Bond with synthetic data, to check the level area in both languages and
// both cases of "what is left" (within reach today, or some days away). No account or server.
// /bond-preview?lang=en&case=far picks English and the far case (the panel is a modal, so no buttons).
const row = (source: ClosenessSummary['today'][number]['source'], pointsEach: number, dailyCap: number, count = 0) =>
  ({ source, pointsEach, dailyCap, count, points: count * pointsEach });
function sample(zh: boolean, near: boolean): ClosenessSummary {
  return {
    locale: zh ? 'zh-Hans' : 'en', localDate: '2026-12-16', level: 3, title: zh ? '渐渐熟悉' : 'Getting Familiar', total: 130,
    pointsIntoLevel: near ? 45 : 5, pointsForNextLevel: 65, nextTitle: { level: 5, title: zh ? '花园好友' : 'Garden Friend' }, maxed: false,
    greeting: zh ? '今天的花园很安静，我在这儿等你。' : 'The garden is quiet today. I was waiting for you.', daysTogether: 12,
    today: [row('CHECK_IN', 10, 1), row('STREAK_7', 20, 1), row('EVENT', 5, 3), row('MOMENT_LIKE', 2, 3), row('FAIRY_TAP', 1, 5), row('WEEKLY_READ', 15, 1)],
    checkIn: { checkedInToday: false, streak: 3, cycleDay: 3, graceAvailable: true, checkInsToStreakReward: 4 },
    monthly: null, collection: { owned: 4, received: 9, total: 24 },
    unlocks: [{ level: 5, key: 'MORE_RARE_KEEPSAKES', status: 'live', unlocked: false }, { level: 12, key: 'AVATAR_FRAME', status: 'live', unlocked: false }],
    levelRewards: Array.from({ length: 19 }, (_, i) => ({ level: i + 2, foods: 5,
      piece: i + 2 === 4 ? { petId: 'puppy' as const, id: 'petal-capelet', row: 'collar', name: zh ? '花瓣小披肩' : 'Petal Capelet' } : null })),
  };
}

export default function BondPreview() {
  useEffect(() => { if (__DEV__) void SplashScreen.hideAsync(); }, []);
  const params = useLocalSearchParams<{ lang?: string; case?: string }>();
  const zh = params.lang !== 'en', near = params.case !== 'far';
  if (!__DEV__) return <Redirect href="/" />;
  return <View style={{ flex: 1, backgroundColor: '#2B524A' }}>
    <OurBondPanel visible locale={zh ? 'zh-Hans' : 'en'} summary={sample(zh, near)} loading={false} onClose={() => {}} />
  </View>;
}
