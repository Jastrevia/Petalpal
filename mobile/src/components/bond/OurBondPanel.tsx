import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import type { ClosenessSource, ClosenessSummary } from '../../services/fairyCloseness';
import { useAvatarCollection } from '../../services/avatars';
import { AvatarCollection } from '../avatars/AvatarCollection';
import { AVATAR_ART } from '../avatars/avatarArt';
import { avatarCopy } from '../avatars/avatarCopy';
import { usePanelTheme, type PanelTheme } from '../features/PanelTheme';
import { pickTapLine, RECENT_TAP_LINES } from '../garden/fairy/tapLines';
import { bondCopy, BOND_TIERS, type BondLocale } from './bondCopy';
import { useFairyName } from '../../services/fairyName';
import { keepsakeArt } from './keepsakeArt';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useBarClearance } from '../../hooks/useBarClearance';
import { useUprightWidth } from '../../hooks/uprightWidth';
import { ACCESSORY_ICONS, OWN_PIECE_ICONS } from '../garden/critters/accessoryIcons';
import { ownPieceName } from '../garden/critters/petRing';
import { nextLevelPlan } from './bondProgress';

// The owner's PPL illustration, cut out with soft contact shadows baked in, lying on a
// watercolor stone deck painted once for each panel theme (same composition, day and night).
const PPL = require('@/assets/bond/ppl-lying.webp');
const DECK = { light: require('@/assets/bond/garden-deck-light.webp'), dark: require('@/assets/bond/garden-deck-dark.webp') };
const REWARD = require('@/assets/keepsakes/star-candy-jar.webp');
// Each check-in day of the round is a painted crocus: open once checked in, a bud until then.
const BLOOM = require('@/assets/bond/checkin-bloom.webp');
const BUD = require('@/assets/bond/checkin-bud.webp');
// The pet ring's painted food bowl stands for the level-up treats.
const TREATS = require('@/assets/garden/pets/ring/feed.webp');
// A piece as its own dog wears it (the Maltese's are painted differently), else the catalog icon.
const pieceIcon = (piece: { petId: string; id: string }) => OWN_PIECE_ICONS[piece.petId]?.[piece.id] ?? ACCESSORY_ICONS[piece.id];
// One painted medallion per Today's progress row; the 7th-day bonus reuses its reward keepsake.
const TASK_ART: Record<ClosenessSource, ImageSourcePropType> = {
  CHECK_IN: require('@/assets/bond/task-check-in.webp'),
  STREAK_7: REWARD,
  EVENT: require('@/assets/bond/task-write-mood.webp'),
  MOMENT_LIKE: require('@/assets/bond/task-like-moments.webp'),
  FAIRY_TAP: require('@/assets/bond/task-garden-time.webp'),
  WEEKLY_READ: require('@/assets/bond/task-weekly-report.webp'),
};
// Medallions keep a light ground in both themes, like the Friends panel's avatar circles.
const MEDALLION = '#EAE8D7';

// Our Bond (亲密度): PPL resting on the garden ledge, then level and progress, today's progress,
// check-in rewards, levels and unlocks, the avatar collection, quiet serif type on the panel theme.
// The check-in itself lives in the Garden calendar; the keepsake book lives in Collection (the Garden
// dock), which also opens the avatars, as Me does.
export function OurBondPanel({ visible, locale, summary, loading, onClose }: {
  visible: boolean; locale: BondLocale; summary: ClosenessSummary | null; loading: boolean; onClose: () => void;
}) {
  const clear = useBarClearance(12), maxWidth = useUprightWidth(440, 12);
  const fairyName = useFairyName();
  const copy = bondCopy(locale, fairyName);
  const { theme, light } = usePanelTheme();
  const styles = useMemo(() => makeStyles(theme, light), [theme, light]);
  const reducedMotion = useReducedMotion();
  const [avatarsOpen, setAvatarsOpen] = useState(false);
  const avatarWords = avatarCopy(locale);
  const { collection: avatars } = useAvatarCollection(visible, summary?.level);
  const [said, setSaid] = useState<{ key: number; text: string } | null>(null);
  const [heroWidth, setHeroWidth] = useState(0);
  const recentLines = useRef<string[]>([]);
  const zh = locale === 'zh-Hans';
  // A level's title is its tier's, in the owner's language first.
  const titleOf = (level: number) => {
    const item = [...BOND_TIERS].reverse().find(entry => level >= entry.level) ?? BOND_TIERS[0];
    return zh ? item.zh : item.en;
  };
  const named = (text: string) => text.split('{fairy}').join(fairyName);
  const plan = summary ? nextLevelPlan(summary) : null;
  // The next level's title, only when it is a new one (Lv 3 and Lv 4 share theirs).
  const newTitle = (level: number) => (titleOf(level) !== titleOf(level - 1) ? titleOf(level) : undefined);
  const planText = !plan || plan.kind === 'maxed' ? copy.maxed
    : plan.kind === 'today' ? named(copy.nextToday(copy.joinSteps(plan.steps.map(step => copy.step[step.source](step.times))), plan.level, newTitle(plan.level)))
    : copy.nextDays(plan.days, plan.level, newTitle(plan.level));
  // The next few levels' gifts, for the strip under the progress line.
  const upcoming = summary && !summary.maxed ? (summary.levelRewards ?? []).filter(item => item.level > summary.level).slice(0, 6) : [];
  const progress = summary?.pointsForNextLevel ? Math.min(1, summary.pointsIntoLevel / summary.pointsForNextLevel) : 1;

  // She answers with the same on-device lines as in the Garden, skipping the last few shown.
  const tapPpl = () => {
    const line = pickTapLine('idle', locale, recentLines.current);
    if (!line) return;
    recentLines.current = [line.id, ...recentLines.current].slice(0, RECENT_TAP_LINES);
    setSaid(previous => ({ key: (previous?.key ?? 0) + 1, text: line.text }));
  };
  const quote = said?.text ?? summary?.greeting;

  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <View style={[styles.backdrop, clear]}>
      <View accessibilityViewIsModal accessibilityLabel={copy.title} style={[styles.sheet, { maxWidth }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.hero} onLayout={event => setHeroWidth(event.nativeEvent.layout.width)}>
            {heroWidth ? <>
              <Image source={light ? DECK.light : DECK.dark} style={heroBox(heroWidth, DECK_BOX)} accessible={false} />
              <Pressable accessibilityRole="button" accessibilityLabel={copy.tapPpl} accessibilityHint={copy.tapHint}
                disabled={!summary} onPress={tapPpl} style={[heroBox(heroWidth, PPL_BOX), styles.focus]}>
                <Image source={PPL} style={styles.fill} resizeMode="contain" accessible={false} />
              </Pressable>
            </> : null}
          </View>

          <View style={styles.body}>
            <Text style={styles.eyebrow}>{copy.withPpl}</Text>
            <Text accessibilityRole="header" style={styles.title}>{copy.title}</Text>
            {/* Days together and keepsakes as two small chips under the title, not a big block. */}
            {summary ? <View style={styles.chips}>
              <Chip styles={styles} icon={BLOOM} label={copy.chipDays(summary.daysTogether ?? 0)} />
              <Chip styles={styles} icon={REWARD} round label={copy.chipKeepsakes(summary.collection.received)} />
            </View> : null}
            {!summary ? <View style={styles.status}>
              {loading ? <ActivityIndicator color={theme.gold} accessibilityLabel={copy.loading} /> : <Text style={styles.muted}>{copy.error}</Text>}
            </View> : <>
              {quote ? <Animated.Text key={said?.key ?? 0} entering={said && !reducedMotion ? FadeIn.duration(320) : undefined}
                accessibilityLiveRegion="polite" style={styles.quote}>“{quote}”</Animated.Text> : null}
              <Text style={styles.hint}>{copy.tapHint}</Text>

              <View style={styles.levelRow}>
                <Text style={styles.level}>Lv {summary.level} · <Text style={styles.tier}>{titleOf(summary.level)}</Text></Text>
              </View>
              <View style={styles.track}><View style={[styles.trackFill, { width: `${Math.round(progress * 100)}%` }]} /></View>
              {/* What is left, as things to do today or ordinary days, never as bare points (bondProgress.ts). */}
              <Text style={styles.next}>{planText}</Text>
              {/* The gifts of the next few levels as one compact strip that scrolls sideways: the dogs' piece
                  a level opens, its treats and an avatar (server data); the next level's card is framed in gold. */}
              {upcoming.length ? <View style={styles.gifts}>
                <Text style={styles.giftsTitle}>✦ {copy.upcoming}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.giftStrip}>
                  {upcoming.map((item, index) => {
                    // Each dog names its pieces its own way (the Maltese's differ); the server's name is the fallback.
                    const piece = item.piece ? copy.giftPiece(ownPieceName(item.piece.petId, item.piece.id, zh ? 'zh-Hans' : 'en') ?? item.piece.name, copy.pets[item.piece.petId]) : null;
                    const extras = copy.giftExtras(item.foods, Boolean(avatars?.bondOn));
                    return <View key={item.level} accessible accessibilityLabel={`${copy.nextGifts(item.level)}: ${[piece, extras].filter(Boolean).join(', ')}`}
                      style={[styles.giftCard, index === 0 && styles.giftCardNext]}>
                      <Text style={[styles.giftLevel, index === 0 && styles.goldText]}>Lv {item.level}</Text>
                      <View style={styles.giftArts}>
                        {item.piece && pieceIcon(item.piece) ? <Image source={pieceIcon(item.piece)} style={styles.giftArt} resizeMode="cover" accessible={false} /> : null}
                        <Image source={TREATS} style={[styles.giftArt, item.piece && styles.giftArtOverlap]} resizeMode="cover" accessible={false} />
                        {avatars?.bondOn ? <Image source={AVATAR_ART['l1-02'] ?? REWARD} style={[styles.giftArt, styles.giftArtOverlap]} resizeMode="cover" accessible={false} /> : null}
                      </View>
                      {piece ? <Text style={styles.giftText} numberOfLines={2}>{piece}</Text> : null}
                      <Text style={styles.tiny} numberOfLines={2}>{extras}</Text>
                    </View>;
                  })}
                </ScrollView>
              </View> : null}
              {/* Avatar rewards already waiting (server data). */}
              {avatars?.bondOn && avatars.ready > 0 ? <Pressable accessibilityRole="button" onPress={() => setAvatarsOpen(true)} style={({ pressed }) => [styles.avatarHint, avatars.ready > 0 && styles.avatarHintReady, pressed && styles.pressed, styles.focus]}>
                <Text style={[styles.avatarHintText, avatars.ready > 0 && styles.avatarHintTextReady]}>
                  ✦ {avatars.ready > 1 ? avatarWords.rewardsReady(avatars.ready) : avatarWords.rewardReady}
                </Text>
              </Pressable> : null}


              <Text style={[styles.checkInLine, summary.checkIn.checkedInToday && styles.checkInDone]}>
                {summary.checkIn.checkedInToday ? copy.checkedIn : copy.checkInWaiting}
              </Text>

              {/* One section for today: this round of check-ins, then what today has earned. */}
              <Section styles={styles} title={copy.today}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{copy.thisRound}</Text>
                  <Text style={styles.small}>{copy.days(summary.checkIn.cycleDay, 7)}</Text>
                </View>
                <View style={styles.week}>
                  {Array.from({ length: 7 }, (_, i) => i + 1).map(day => <View key={day} style={styles.weekDay}>
                    {day === 7 ? <Image source={REWARD} style={[styles.dayCircle, styles.dayReward, day > summary.checkIn.cycleDay && styles.dim]} resizeMode="cover" />
                      : <Image source={day <= summary.checkIn.cycleDay ? BLOOM : BUD} resizeMode="contain" accessible={false}
                        style={[styles.dayFlower, day > summary.checkIn.cycleDay && styles.dayBud]} />}
                    <Text style={[styles.tiny, day === summary.checkIn.cycleDay && styles.dayToday]}>{copy.day(day)}</Text>
                  </View>)}
                </View>
                <Text style={styles.caption}>{copy.seventh}</Text>
                {summary.today.filter(row => row.source !== 'STREAK_7' || row.count > 0).map((row, index) => <View key={row.source} style={[styles.row, index > 0 && styles.rowRule]}>
                  <Image source={TASK_ART[row.source]} style={styles.medallion} resizeMode="cover" accessible={false} />
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{copy.sources[row.source]}</Text>
                    <Text style={styles.small}>{copy.points(row.pointsEach)}</Text>
                  </View>
                  {row.count >= row.dailyCap ? <Text style={styles.done}>{copy.done}</Text>
                    : <Text style={styles.count}>{row.count} / {row.dailyCap}</Text>}
                </View>)}
                {summary.monthly ? <View style={[styles.limited, styles.gapTop]}>
                  {keepsakeArt(summary.monthly.keepsake.id) ? <Image source={keepsakeArt(summary.monthly.keepsake.id)!} style={styles.limitedArt} resizeMode="cover" /> : null}
                  <Text style={[styles.small, styles.flex]}>{copy.thisMonth} · {copy.days(summary.monthly.checkIns, summary.monthly.needed)} · {summary.monthly.earned
                    ? `${copy.earnedThisMonth} · ${summary.monthly.keepsake.name}` : copy.limited(summary.monthly.keepsake.name, summary.monthly.needed)}</Text>
                </View> : null}
              </Section>

              <Section styles={styles} title={copy.levels}>
                <Text style={styles.avatarNote}>✦ {copy.everyLevel}</Text>
                {BOND_TIERS.map((item, index) => {
                  // Only rewards that work today: one not built yet is not announced (App Review 2.1: no
                  // "coming soon" features).
                  const unlock = summary.unlocks.find(entry => entry.level === item.level && entry.status !== 'coming_soon');
                  const reached = summary.level >= item.level;
                  return <View key={item.level} style={[styles.levelItem, index > 0 && styles.rowRule]}>
                    <Text style={[styles.levelNumber, reached && styles.goldText]}>Lv {item.level}</Text>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{zh ? item.zh : item.en}</Text>
                      {unlock ? <Text style={styles.tiny}>{copy.unlocks[unlock.key] ?? unlock.key}</Text> : null}
                      <Text style={[styles.tiny, styles.avatarMark]}>✦ {avatarWords.milestoneAvatar(item.level)}{reached && avatars?.pending.some(reward => reward.level === item.level && reward.eligible > 0) ? ` · ${avatarWords.milestoneWaiting}` : ''}</Text>
                    </View>
                    <Text style={[styles.levelState, reached && styles.goldText]}>{reached ? copy.reached : copy.levelLocked}</Text>
                  </View>;
                })}
              </Section>

              {/* The avatar collection (Avatar System V1.0): the same screen and data as Me and Collection. */}
              <Pressable accessibilityRole="button" accessibilityLabel={`${avatarWords.entry}, ${avatars ? avatarWords.entryCount(avatars.owned.length, avatars.total) : ''}${avatars?.ready ? `, ${avatarWords.entryPending(avatars.ready)}` : ''}`}
                onPress={() => setAvatarsOpen(true)} style={({ pressed }) => [styles.bookButton, styles.focus, pressed && styles.pressed]}>
                <View style={styles.thumbs}>
                  {(avatars?.owned.length ? avatars.owned.slice(-3) : ['fairy-1', 'l1-02', 'l1-05']).map((id, index) => AVATAR_ART[id]
                    ? <Image key={id} source={AVATAR_ART[id]} style={[styles.thumb, index > 0 && styles.thumbOverlap]} resizeMode="cover" accessible={false} /> : null)}
                </View>
                <Text style={styles.bookText}>{avatarWords.entry}</Text>
                <View style={styles.entrySide}>
                  {avatars?.ready ? <Text style={styles.entryBadge}>{avatarWords.entryPending(avatars.ready)}</Text> : null}
                  <Text style={styles.small}>{avatars ? avatarWords.entryCount(avatars.owned.length, avatars.total) : ''} ›</Text>
                </View>
              </Pressable>


            </>}
          </View>
        </ScrollView>
        {/* Outside the ScrollView so × stays in the corner while the panel scrolls. */}
        <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={onClose} style={[styles.close, styles.focus]}>
          <Text style={styles.closeText}>×</Text>
        </Pressable>
      </View>
    </View>
    <AvatarCollection visible={avatarsOpen} locale={locale} onClose={() => setAvatarsOpen(false)} />
  </Modal>;
}

// Hero geometry in units of the 1024² deck painting, scaled to the hero's width: the painting
// shows from 23% down, PPL's elbows rest on the front slabs and her knees on the back ones.
// HERO_CROP: painting units cut from the top (sky) so the hero stays short on phones.
const HERO_CROP = 250;
const DECK_BOX = { left: 0, top: -236 - HERO_CROP, width: 1024, height: 1024 };
const PPL_BOX = { left: 62, top: 276 - HERO_CROP, width: 900, height: 900 * 572 / 1000 };
const heroBox = (width: number, box: typeof DECK_BOX) => {
  const k = width / 1024;
  return { position: 'absolute' as const, left: box.left * k, top: box.top * k, width: box.width * k, height: box.height * k };
};

type Styles = ReturnType<typeof makeStyles>;

function Chip({ styles, icon, label, round = false }: { styles: Styles; icon: ImageSourcePropType; label: string; round?: boolean }) {
  return <View accessible accessibilityLabel={label} style={styles.chip}>
    <Image source={icon} style={[styles.chipIcon, round && styles.chipIconRound]} resizeMode={round ? 'cover' : 'contain'} accessible={false} />
    <Text style={styles.chipText}>{label}</Text>
  </View>;
}

// A serif heading between two gold hairlines.
function Section({ styles, title, children }: { styles: Styles; title: string; children: ReactNode }) {
  return <View style={styles.section}>
    <View style={styles.sectionHead}><View style={styles.hairline} /><Text style={styles.sectionTitle}>{title}</Text><View style={styles.hairline} /></View>
    {children}
  </View>;
}

function makeStyles(theme: PanelTheme, light: boolean) {
  const hair = `${theme.gold}73`;
  const softHair = `${theme.gold}3A`;
  // Gold text needs a deeper shade on cream to keep 4.5:1 contrast.
  const goldText = light ? '#7E5F25' : theme.gold;
  return StyleSheet.create({
    backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12, backgroundColor: '#0B1F1B99' },
    sheet: { width: '100%', maxHeight: '94%', borderRadius: 26, overflow: 'hidden', backgroundColor: theme.background, borderWidth: 1, borderColor: hair },
    content: { paddingBottom: 22 },
    hero: { width: '100%', aspectRatio: 1024 / 540, overflow: 'hidden', backgroundColor: theme.background },
    fill: { width: '100%', height: '100%' },
    close: { position: 'absolute', top: 12, right: 12, zIndex: 2, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gold },
    closeText: { fontSize: 22, lineHeight: 26, color: theme.text },
    body: { paddingHorizontal: 22, paddingTop: 12 },
    status: { padding: 24, alignItems: 'center' },
    eyebrow: { textAlign: 'center', fontSize: 10, fontWeight: '600', letterSpacing: 2.4, textTransform: 'uppercase', color: theme.muted },
    title: { textAlign: 'center', fontFamily: 'serif', fontSize: 34, color: theme.text, marginTop: 2 },
    quote: { textAlign: 'center', fontFamily: 'serif', fontStyle: 'italic', fontSize: 16, lineHeight: 22, color: theme.muted, marginTop: 8, paddingHorizontal: 6 },
    hint: { textAlign: 'center', fontSize: 9.5, fontWeight: '600', letterSpacing: 2, textTransform: 'uppercase', color: goldText, marginTop: 7 },
    levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 20 },
    level: { fontFamily: 'serif', fontSize: 20, color: theme.text },
    tier: { fontStyle: 'italic', color: theme.text },
    gifts: { marginTop: 12, gap: 8 },
    giftsTitle: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, color: theme.gold },
    giftStrip: { gap: 8, paddingRight: 4 },
    giftCard: { width: 128, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: softHair, gap: 6 },
    giftCardNext: { borderColor: theme.gold },
    giftLevel: { fontFamily: 'serif', fontSize: 15, color: theme.text },
    giftArts: { flexDirection: 'row' },
    giftArt: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: theme.gold, backgroundColor: MEDALLION },
    giftArtOverlap: { marginLeft: -8 },
    giftText: { fontFamily: 'serif', fontSize: 13, color: theme.text },
    track: { height: 3, borderRadius: 2, overflow: 'hidden', marginTop: 8, backgroundColor: light ? theme.input : theme.frame },
    trackFill: { height: '100%', borderRadius: 2, backgroundColor: theme.gold },
    next: { textAlign: 'right', fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, color: theme.muted, marginTop: 5 },
    chips: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 5, paddingRight: 11, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: hair, backgroundColor: `${theme.gold}14` },
    chipIcon: { width: 20, height: 20 },
    chipIconRound: { borderRadius: 10 },
    chipText: { fontFamily: 'serif', fontSize: 13, color: theme.text },
    checkInLine: { textAlign: 'center', fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, color: theme.muted, marginTop: 8 },
    checkInDone: { color: light ? '#4F7A5E' : '#9CC5A7' },
    section: { marginTop: 22 },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    hairline: { flex: 1, height: 1, backgroundColor: hair },
    sectionTitle: { fontFamily: 'serif', fontSize: 19, color: theme.text },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
    rowRule: { borderTopWidth: 1, borderTopColor: softHair },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rowText: { flex: 1 },
    rowTitle: { fontFamily: 'serif', fontSize: 16, color: theme.text },
    medallion: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: theme.gold, backgroundColor: MEDALLION },
    small: { fontSize: 12, color: theme.muted },
    tiny: { fontSize: 10, color: theme.muted },
    caption: { textAlign: 'center', fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, color: theme.muted },
    muted: { fontSize: 13, color: theme.muted, textAlign: 'center' },
    count: { fontFamily: 'serif', fontSize: 16, color: theme.muted },
    done: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 16, color: goldText },
    week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 6 },
    weekDay: { alignItems: 'center', gap: 4, width: '13.5%' },
    dayCircle: { width: 30, height: 30, borderRadius: 17, borderWidth: 1, borderColor: hair, alignItems: 'center', justifyContent: 'center' },
    dayGot: { borderColor: theme.gold, backgroundColor: '#D6C3EC' },
    dayReward: { width: 38, height: 38, borderRadius: 19, borderColor: theme.gold, backgroundColor: MEDALLION },
    dayNumber: { fontFamily: 'serif', fontSize: 15, color: theme.muted },
    dayNumberGot: { color: '#4B3B69' },
    dayFlower: { width: 36, height: 36 },
    // Buds stay in colour (never grey or wilted), just quieter until the day is checked in.
    dayBud: { opacity: light ? 0.62 : 0.82 },
    dayToday: { color: theme.text, fontWeight: '600' },
    dim: { opacity: 0.78 },
    gapTop: { marginTop: 12 },
    limited: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
    limitedArt: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: theme.gold, backgroundColor: MEDALLION },
    flex: { flex: 1 },
    levelItem: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 8 },
    levelNumber: { width: 40, fontFamily: 'serif', fontSize: 14, color: theme.muted },
    levelState: { fontSize: 9.5, fontWeight: '600', letterSpacing: 1.8, textTransform: 'uppercase', color: theme.muted, opacity: 0.8 },
    goldText: { color: goldText, opacity: 1 },
    bookButton: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: theme.gold, backgroundColor: theme.surface },
    thumbs: { flexDirection: 'row' },
    thumb: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: theme.gold, backgroundColor: MEDALLION },
    thumbOverlap: { marginLeft: -9 },
    bookText: { flex: 1, fontFamily: 'serif', fontSize: 17, color: theme.text },
    bookButtonNext: { marginTop: 10 },
    entrySide: { alignItems: 'flex-end', gap: 3 },
    entryBadge: { fontSize: 10, fontWeight: '600', letterSpacing: 1, textTransform: 'uppercase', color: goldText },
    avatarHint: { alignSelf: 'flex-end', marginTop: 6, paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999 },
    avatarHintReady: { borderWidth: 1, borderColor: theme.gold, backgroundColor: `${theme.gold}1F` },
    avatarHintText: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 13, color: theme.muted },
    avatarHintTextReady: { fontStyle: 'normal', color: theme.text },
    avatarNote: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 13, lineHeight: 18, color: theme.muted, textAlign: 'center', marginBottom: 4 },
    avatarMark: { color: goldText, opacity: 0.9, marginTop: 1 },
    pressed: { opacity: 0.8 },
    // Keyboard focus keeps a ring, in the panel's colours rather than the browser's blue (as in the calendar).
    focus: Platform.OS === 'web' ? { outlineColor: light ? '#416651' : '#D6C58B' } : {},
  });
}
