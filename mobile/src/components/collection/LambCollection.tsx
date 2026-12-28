import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { claimLamb, LAMB_IDS, useYearLambs, wearGoatFrame, type LambGiftId, type LambGoalId, type LambId, type LambSource, type YearLambs } from '../../services/yearLambs';
import type { BondLocale } from '../bond/bondCopy';
import { ComfortButton, ComfortChoice, ComfortSheet, useComfortStyles } from '../fairy/ComfortSheet';
import { TeaTogether } from '../fairy/TeaTogether';
import { gardenLamb, useGardenLambChoice } from '../../services/gardenLamb';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import { useUprightWidth } from '../../hooks/uprightWidth';
import { useAuth } from '../../services/auth';
import { UserAvatar } from '../avatars/UserAvatar';
import { lambAvatar, LAMB_ART, LAMB_NAMES } from './lambArt';

// The Year of the Goat lambs (羊年小羊), in Collection: six lambs, two that come with the New Year's
// and Spring Festival letters and four for small things, in any order and with no last day. Which lamb
// comes is a surprise. A lamb that came can be worn as the avatar, and all six open the New Year frame.
export const LAMB_COPY = {
  en: { title: 'Year of the Goat lambs', close: 'Close', count: (owned: number, total: number) => `${owned} / ${total}`, waiting: 'A lamb is waiting', home: 'home', away: 'not here yet',
    intro: 'Six lambs, and each one that comes is a surprise. There is no hurry and no last day.', ways: 'How they come',
    gifts: { 'new-year': 'A New Year gift', 'spring-festival': 'A Spring Festival gift' } as Record<LambGiftId, string>,
    goals: { 'check-in': (n: number) => `Check in with PPL on ${n} days`, event: (n: number) => `Save ${n} Events`, journal: (n: number) => `Write ${n} journal pages`, tea: () => 'Have tea with PPL' } as Record<LambGoalId, (n: number) => string>,
    from: (iso: string) => `From ${new Date(`${iso}T12:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`,
    welcome: 'Welcome it', tea: 'Make tea', here: 'Here', failed: "That didn't go through. Try again.",
    came: (name: string) => `A new friend: ${name}`, cameNote: 'It will come for walks in your Garden, too.', nice: 'Hello, little one', seen: 'It is happy to be here.', asAvatar: 'Use as my avatar', isAvatar: 'This is your avatar now', letOut: 'Let it into the Garden', bringIn: 'Let it rest indoors', out: 'It is out in your Garden. Tap it for a playful head-butt.', back: 'Back', open: 'Tap to look closer',
    frame: 'New Year avatar frame', frameNote: 'When all six are home, this frame is yours. It moves, and goes round any avatar.', wear: 'Wear it', takeOff: 'Take it off', worn: 'You are wearing it. Friends see it too.', earned: 'All six are home. The frame is yours.' },
  'zh-Hans': { title: '羊年小羊', close: '关闭', count: (owned: number, total: number) => `${owned} / ${total}`, waiting: '有小羊在等你', home: '已经来了', away: '还没来',
    intro: '一共六只小羊，每次来的是哪一只都是惊喜。不着急，也没有截止的日子。', ways: '小羊怎么来',
    gifts: { 'new-year': '新年礼物', 'spring-festival': '春节礼物' } as Record<LambGiftId, string>,
    goals: { 'check-in': (n: number) => `和 PPL 签到 ${n} 天`, event: (n: number) => `记下 ${n} 件事`, journal: (n: number) => `写 ${n} 页日记`, tea: () => '和 PPL 泡一次茶' } as Record<LambGoalId, (n: number) => string>,
    from: (iso: string) => `${Number(iso.slice(5, 7))}月${Number(iso.slice(8, 10))}日来`,
    welcome: '迎接它', tea: '去泡茶', here: '已来', failed: '刚才没成功，再试一次。',
    came: (name: string) => `${name}来了`, cameNote: '它也会去你的花园里散步。', nice: '你好呀，小羊', seen: '它在这里很开心。', asAvatar: '用它当头像', isAvatar: '现在就是你的头像', letOut: '让它去花园', bringIn: '让它回屋休息', out: '它正在花园里散步，点点它，它会低头顶一下。', back: '回去', open: '点开看看',
    frame: '新春头像框', frameNote: '六只小羊都到家，这个会动的头像框就是你的，配哪个头像都行。', wear: '戴上', takeOff: '摘下', worn: '正戴着，朋友也看得到。', earned: '六只都到家了，头像框是你的了。' },
};

export function LambCollection({ visible, locale, onClose }: { visible: boolean; locale: BondLocale; onClose: () => void }) {
  const clear = useBarClearance(14);
  const copy = LAMB_COPY[locale], names = LAMB_NAMES[locale];
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme, light), [theme, light]);
  const { state, reload } = useYearLambs(visible);
  const [busy, setBusy] = useState<string | null>(null), [failed, setFailed] = useState(false);
  const [came, setCame] = useState<{ id: LambId; fresh: boolean } | null>(null), [tea, setTea] = useState(false);
  const sheet = useUprightWidth(400, 14);
  const cell = Math.floor((sheet - 38 - 2 * 8) / 3);
  const act = async (key: string, work: () => Promise<unknown>) => {
    setBusy(key); setFailed(false);
    try { await work(); } catch { setFailed(true); } finally { setBusy(null); }
  };
  const welcome = (source: LambSource) => act(source, async () => { const result = await claimLamb(source); if (result.lamb) setCame({ id: result.lamb, fresh: result.created }); });
  const { session } = useAuth(), avatar = session?.user.avatar;
  const owned = new Set(state?.lambs.map(lamb => lamb.id));

  const row = (key: LambSource, label: string, { claimed, ready, note }: { claimed: boolean; ready: boolean; note: string }) => <View key={key} testID={`lamb-way-${key}`} style={styles.way}>
    <View style={styles.wayText}>
      <Text style={styles.wayTitle}>{label}</Text>
      {claimed ? null : <Text style={styles.small}>{note}</Text>}
    </View>
    {claimed ? <Text style={styles.here}>✓ {copy.here}</Text>
      : ready ? <SmallButton styles={styles} title={copy.welcome} label={`${copy.welcome}, ${label}`} busy={busy === key} disabled={Boolean(busy)} onPress={() => void welcome(key)} />
      : key === 'tea' ? <SmallButton styles={styles} quiet title={copy.tea} label={copy.tea} disabled={Boolean(busy)} onPress={() => setTea(true)} /> : null}
  </View>;

  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={[styles.backdrop, clear]}>
      <View accessibilityViewIsModal accessibilityLabel={copy.title} style={[styles.sheet, { width: sheet }]} testID="lamb-collection">
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
          {state ? <>
            <Text style={styles.count}>{copy.count(state.lambs.length, state.total)}</Text>
            <Text style={styles.intro}>{copy.intro}</Text>
            <View style={styles.grid}>
              {LAMB_IDS.map(id => <Pressable key={id} testID={`lamb-${id}`} accessibilityRole="button" accessibilityState={{ disabled: !owned.has(id) }} disabled={!owned.has(id)}
                accessibilityLabel={`${names[id]}, ${owned.has(id) ? copy.home : copy.away}`} accessibilityHint={owned.has(id) ? copy.open : undefined}
                onPress={() => setCame({ id, fresh: false })} style={({ pressed }) => [styles.cell, { width: cell }, pressed && styles.pressed]}>
                <Image source={LAMB_ART[id]} style={[{ width: cell, height: cell }, !owned.has(id) && styles.faint]} resizeMode="contain" accessible={false} />
                <Text numberOfLines={1} style={[styles.label, !owned.has(id) && styles.dim]}>{names[id]}</Text>
              </Pressable>)}
            </View>

            <Text accessibilityRole="header" style={styles.section}>{copy.ways}</Text>
            {state.gifts.map(gift => row(gift.id, copy.gifts[gift.id], { claimed: gift.claimed, ready: gift.open, note: gift.open ? copy.waiting : copy.from(gift.from) }))}
            {state.goals.map(goal => row(goal.id, copy.goals[goal.id](goal.needed), { claimed: goal.claimed, ready: goal.done >= goal.needed, note: copy.count(goal.done, goal.needed) }))}
            {failed ? <Text accessibilityLiveRegion="polite" style={styles.failed}>{copy.failed}</Text> : null}

            <View style={styles.frameRow} testID="goat-frame">
              <View style={[styles.frameArt, !state.frame.earned && styles.frameAway]}><UserAvatar avatar={avatar} frame={state.frame.id} size={66} /></View>
              <View style={styles.wayText}>
                <Text style={styles.wayTitle}>{copy.frame}</Text>
                <Text style={styles.small}>{state.frame.worn ? copy.worn : state.frame.earned ? copy.earned : copy.frameNote}</Text>
              </View>
              {state.frame.earned ? <SmallButton styles={styles} quiet={state.frame.worn} title={state.frame.worn ? copy.takeOff : copy.wear} label={`${state.frame.worn ? copy.takeOff : copy.wear}, ${copy.frame}`}
                busy={busy === 'frame'} disabled={Boolean(busy)} onPress={() => void act('frame', () => wearGoatFrame(!state.frame.worn))} /> : null}
            </View>
          </> : <ActivityIndicator style={styles.loading} color={theme.gold} />}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={styles.close}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
    </View>
    {came ? <LambCard lamb={came.id} fresh={came.fresh} lambs={state?.lambs} locale={locale} onClose={() => setCame(null)} /> : null}
    {tea ? <TeaTogether onClose={() => { setTea(false); void reload(); }} /> : null}
  </Modal>;
}

const CARD_COLUMN = { alignSelf: 'stretch', gap: 12 } as const, CARD_ROW = { alignSelf: 'stretch', flexDirection: 'row', gap: 10 } as const, CARD_HALF = { flex: 1 } as const;
/** One lamb up close: when it has just come, or tapped among the others. It can be worn as the avatar. */
function LambCard({ lamb, fresh, lambs, locale, onClose }: { lamb: LambId; fresh: boolean; lambs?: YearLambs['lambs']; locale: BondLocale; onClose: () => void }) {
  const copy = LAMB_COPY[locale], styles = useComfortStyles(), title = fresh ? copy.came(LAMB_NAMES[locale][lamb]) : LAMB_NAMES[locale][lamb];
  const { session, updateAvatar } = useAuth();
  const worn = session?.user.avatar === lambAvatar(lamb);
  // One lamb is out in the Garden at a time: this one, or it can be let out in place of the other.
  const { choice, choose } = useGardenLambChoice(session?.user.id);
  const out = choice !== undefined && gardenLamb(lambs, choice) === lamb;
  // A phone on its side is short: a smaller picture, and the two choices side by side, keep every button on the screen.
  const { height } = useWindowDimensions(), short = height < 500;
  const art = Math.min(220, Math.max(84, height - (short ? 291 : 341)));
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const wear = async () => {
    setBusy(true); setFailed(false);
    try { await updateAvatar(lambAvatar(lamb)); } catch { setFailed(true); } finally { setBusy(false); }
  };
  return <ComfortSheet testID="lamb-card" label={title} onClose={onClose}>
    <Image source={LAMB_ART[lamb]} style={{ width: art, height: art }} resizeMode="contain" accessible={false} />
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
    <Text accessibilityLiveRegion="polite" style={styles.caption}>{failed ? copy.failed : fresh ? copy.cameNote : out ? copy.out : worn ? copy.isAvatar : copy.seen}</Text>
    <View style={short ? CARD_ROW : CARD_COLUMN}>
      {choice === undefined ? null : <View style={short && CARD_HALF}>{out ? <ComfortChoice title={copy.bringIn} onPress={() => choose('none')} />
        : <ComfortButton title={copy.letOut} onPress={() => choose(lamb)} />}</View>}
      {worn ? null : <View style={short && CARD_HALF}><ComfortChoice title={copy.asAvatar} onPress={() => { if (!busy) void wear(); }} /></View>}
    </View>
    <ComfortButton quiet title={fresh ? copy.nice : copy.back} onPress={onClose} />
  </ComfortSheet>;
}

function SmallButton({ styles, title, label, onPress, quiet = false, busy = false, disabled = false }: {
  styles: ReturnType<typeof makeStyles>; title: string; label: string; onPress: () => void; quiet?: boolean; busy?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, quiet && styles.buttonQuiet, pressed && styles.pressed]}>
    {busy ? <ActivityIndicator size="small" color={styles.buttonText.color} /> : <Text style={[styles.buttonText, quiet && styles.buttonQuietText]}>{title}</Text>}
  </Pressable>;
}

function makeStyles(theme: PanelTheme, light: boolean) {
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, backgroundColor: '#0B1F1B99' },
    sheet: { maxHeight: '100%', paddingTop: 18, paddingBottom: 18, paddingHorizontal: 18, borderRadius: 26, backgroundColor: theme.background, borderWidth: 1, borderColor: theme.gold },
    scroll: { flexGrow: 0 },
    loading: { marginVertical: 60 },
    title: { textAlign: 'center', fontFamily: 'serif', fontSize: 26, lineHeight: 34, color: theme.text, marginTop: 4, marginHorizontal: 40 },
    count: { textAlign: 'center', fontFamily: 'serif', fontSize: 16, color: theme.gold, marginTop: 2 },
    intro: { textAlign: 'center', fontSize: 13, lineHeight: 19, color: theme.muted, marginTop: 6, marginBottom: 12 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    cell: { alignItems: 'center', marginBottom: 4 },
    faint: { opacity: 0.25 },
    label: { fontFamily: 'serif', fontSize: 14, color: theme.text, marginTop: 4, textAlign: 'center' },
    dim: { opacity: 0.7 },
    section: { fontFamily: 'serif', fontSize: 18, color: theme.text, marginTop: 14, marginBottom: 2 },
    way: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: `${theme.gold}73` },
    wayText: { flex: 1 },
    wayTitle: { fontFamily: 'serif', fontSize: 16, lineHeight: 22, color: theme.text },
    small: { fontSize: 12, lineHeight: 17, color: theme.muted, marginTop: 1 },
    here: { fontFamily: 'serif', fontSize: 14, color: theme.muted },
    button: { minHeight: 44, minWidth: 84, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.gold, borderWidth: 1, borderColor: theme.gold },
    buttonText: { fontFamily: 'serif', fontSize: 15, color: light ? '#1E3A33' : theme.background },
    buttonQuiet: { backgroundColor: 'transparent' },
    buttonQuietText: { color: theme.text },
    pressed: { opacity: .8, transform: [{ scale: 0.97 }] },
    failed: { fontSize: 12, color: theme.muted, textAlign: 'center', marginTop: 8 },
    frameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
    frameArt: { width: 86, height: 86, alignItems: 'center', justifyContent: 'center' },
    frameAway: { opacity: 0.6 },
    close: { position: 'absolute', top: 12, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
      backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gold },
    closeText: { fontSize: 22, lineHeight: 26, color: theme.text },
  });
}
