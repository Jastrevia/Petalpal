import { onboardingTarget } from '../onboarding/onboardingTargets';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GARDEN_FEATURES, gardenFeature } from '../../services/featureCatalog';
import { usePanelTheme } from '../features/PanelTheme';
import { FEATURE_LABELS, FeatureOverlay } from '../features/FeatureOverlay';
import { FEATURE_COLORS } from '../features/FeatureUI';
import { SidebarIllustration } from './SidebarIllustration';
import { usePlanting } from './planting/PlantingContext';
import { FairyMomentsPanel } from '../moments/FairyMomentsPanel';
import { markFairyMomentsRead, refreshFairyRuntime, useFairyRuntime } from '../../services/fairyRuntime';
import { useClosenessSummary } from '../../services/fairyCloseness';
import { useAuth } from '../../services/auth';
import { FairyEntryCard } from '../fairy/FairyEntryCard';
import { OurBondPanel } from '../bond/OurBondPanel';
import { AvatarCollection } from '../avatars/AvatarCollection';
import { AvatarWelcome } from '../avatars/AvatarWelcome';
import { BondLevelUp } from '../avatars/BondLevelUp';
import { momentLocale } from '../moments/momentFormat';
import { startUserRealtime, stopUserRealtime } from '../../services/userRealtime';
import { startFriendAlerts, stopFriendAlerts, useFriendAlerts } from '../../services/friendAlerts';
import { GardenDock } from './GardenDock';
import { GardenRefreshButton } from './GardenRefreshButton';
import { GardenNotices } from './GardenNotices';
import { ClassBreakCard } from './ClassBreakCard';
import { FollowUpCard } from './FollowUpCard';
import { UpdateNotice } from './UpdateNotice';
import { AiConsentPrompt } from '../features/AiConsentPrompt';

import { zhHans } from './fairy/tapLines';
import { gardenTeaOver, onOpenGardenPanel } from './gardenPanelBus';
import { TeaTogether } from '../fairy/TeaTogether';
import { usePauseGardenWhile } from './gardenOverlayPause';
import { useLayoutClass } from '../../hooks/useLayoutClass';

const MOMENTS_CHECK_MS = 5 * 60_000;
// One navigation model; only its sizing changes with the viewport.
// `paused`: the first-time tour is loading or running; the first-visit cards (avatar gift, AI
// question, level-up) wait until it has finished so they never open over it.
export function GardenHud({ onFocusFairy, onOpenLetter, paused = false }: { onFocusFairy?: () => void; onOpenLetter?: (letterId: string) => void; paused?: boolean } = {}) {
  const insets = useSafeAreaInsets();
  const { theme, light } = usePanelTheme();
  const { width, usableWidth, compactHeight: short, phoneChrome: phone } = useLayoutClass();
  const iconSize = phone ? Math.max(28, Math.min(short ? 30 : 38, usableWidth / 10)) : 42;
  const { activeMode, selectedFlower, isGardenLoading, gardenError, refreshGarden, isSaving } = usePlanting();
  const [highlightedFeature, setHighlightedFeature] = useState<string>();
  const [openFeature, setOpenFeature] = useState<string>();
  const { feature: entryFeature } = useLocalSearchParams<{ feature?: string }>();
  const [teaOpen, setTeaOpen] = useState(false);
  // The Garden itself can open a panel (a tapped lawn with flowers opens Events, her tea table opens tea).
  useEffect(() => onOpenGardenPanel(feature => { if (feature === 'tea') { if (paused) gardenTeaOver(); else setTeaOpen(true); } else setOpenFeature(gardenFeature(feature)?.id); }), [paused]);
  // Fairy Moments: when the server has Moments on for this owner, the Fairy icon opens her
  // feed (with a dot for new posts); otherwise it keeps focusing the camera on her.
  // The runtime response carries `moments` only for owners on the server's Moments allowlist.
  const runtime = useFairyRuntime();
  const moments = { enabled: Boolean(runtime?.moments), unread: Boolean(runtime?.moments?.unread) };
  const [momentsOpen, setMomentsOpen] = useState(false);
  // The newest post stands out only on the visit that clears the dots: leaving puts all three back.
  const [momentsHighlight, setMomentsHighlight] = useState(false);
  const leaveMoments = () => { setMomentsOpen(false); setMomentsHighlight(false); markFairyMomentsRead(); };
  // The Fairy icon opens her entry card (亲密度 · Our Bond / 朋友圈 · Fairy Moments) when
  // either room is on; the closeness summary reloads each time the card opens.
  const [entryOpens, setEntryOpens] = useState(0);
  const [entryOpen, setEntryOpen] = useState(false);
  const [bondOpen, setBondOpen] = useState(false);
  // The avatar collection opened from the Fairy Bond level-up celebration.
  const [avatarsOpen, setAvatarsOpen] = useState(false);
  // A panel over the Garden (Events, Friends, Fairy, Me, Our Bond, Moments, avatars) pauses its drawing
  // and clocks, as the petal ring does: the Garden is behind a scrim, and the panel gets the frame budget.
  usePauseGardenWhile(Boolean(openFeature) || teaOpen || bondOpen || momentsOpen || avatarsOpen);
  // Main's one-tap AI question comes first; the level-up waits until it is answered.
  const [aiPromptOpen, setAiPromptOpen] = useState(false);
  // The level-up celebration on screen: the update card waits for it.
  const [levelUpOpen, setLevelUpOpen] = useState(false);
  const closeness = useClosenessSummary(entryOpens);
  const { experience, session } = useAuth();
  const locale = momentLocale(experience?.user.preferredLocale);
  // Being in the app keeps the owner online for friends; visits to their Garden pop up briefly.
  const ownerId = session?.user.id;
  const chinese = zhHans(experience?.user.preferredLocale);
  useEffect(() => {
    if (!ownerId) return;
    startUserRealtime(ownerId);
    startFriendAlerts(ownerId);
    // Her new Moments are recorded when her day is asked for: ask now and then, for the dot.
    const check = setInterval(() => void refreshFairyRuntime(), MOMENTS_CHECK_MS);
    return () => { clearInterval(check); stopFriendAlerts(); };
  }, [ownerId]);
  useEffect(() => () => stopUserRealtime(), []);
  const friendAlerts = useFriendAlerts();
  const friendsDot = friendAlerts.incoming > 0 || friendAlerts.newFriends.length > 0;
  // Only her Moments light this dot, so without them unlocked it never appears.
  const fairyDot = moments.enabled && moments.unread;
  useEffect(() => {
    if (!entryFeature) return;
    if (entryFeature === 'fairy') {
      router.setParams({ feature: undefined });
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Garden: a deep link opens its feature once and clears the route parameter
      setOpenFeature(undefined);
      onFocusFairy?.();
      return;
    }
    if (gardenFeature(entryFeature)?.id !== 'garden') setOpenFeature(gardenFeature(entryFeature)?.id);
    router.setParams({ feature: undefined });
  }, [entryFeature, onFocusFairy]);
  if (activeMode !== 'normal' || selectedFlower) return null;
  const navigationItem = (feature: typeof GARDEN_FEATURES[number]) => {
    const selected = openFeature === feature.id || (feature.id === 'profile' && openFeature === 'settings') || (feature.id === 'garden' && !openFeature);
    const isProfile = feature.id === 'profile';
    const isHovered = highlightedFeature === feature.id;
    // For 'profile' (Me), use the brighter hover/selected visual appearance permanently as default
    const isVisuallyActive = selected || isHovered || isProfile;

    return <Pressable key={feature.id} {...onboardingTarget(`nav.${feature.id}`)} accessibilityRole="button"
      accessibilityLabel={`${FEATURE_LABELS[locale][feature.id] ?? feature.label}${(feature.id === 'fairy' && fairyDot) || (feature.id === 'friends' && friendsDot) ? (chinese ? '，有新内容' : ', something new') : ''}`} accessibilityState={{ selected }} testID={`hud-${feature.id}`}
      onHoverIn={() => setHighlightedFeature(feature.id)} onHoverOut={() => setHighlightedFeature(undefined)}
      onFocus={() => setHighlightedFeature(feature.id)} onBlur={() => setHighlightedFeature(undefined)}
      onPress={() => {
        if (feature.id === 'fairy') {
          setOpenFeature(undefined);
          // Her runtime is fetched as the Garden opens; if that failed (the API still waking),
          // ask again so Fairy Moments joins the card when the answer arrives.
          if (!runtime) void refreshFairyRuntime();
          // Fairy Moments always has a tile (locked until available), so the card always opens.
          setEntryOpen(true); setEntryOpens(count => count + 1);
        } else setOpenFeature(feature.id === 'garden' ? undefined : feature.id);
      }}
      style={({ pressed }) => [styles.bottomItem,
        isVisuallyActive && [styles.selected, { backgroundColor: light ? '#D6E5DCD9' : theme.input, borderColor: theme.gold }],
        pressed && styles.pressed]}>
      <View>
        <SidebarIllustration id={feature.id} size={iconSize} active={isVisuallyActive} />
        {(feature.id === 'fairy' && fairyDot) || (feature.id === 'friends' && friendsDot) ? <View testID={`hud-${feature.id}-dot`} style={[styles.unread, feature.id === 'friends' && styles.unreadBeside, { borderColor: theme.background }]} /> : null}
      </View>
      <Text numberOfLines={1} style={[styles.label, styles.bottomLabel, { fontSize: phone ? 13 : 15, color: theme.text }]}>
        {FEATURE_LABELS[locale][feature.id] ?? feature.label}
      </Text>
    </Pressable>;
  };
  return <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.layer]}>
    <View testID="main-navigation" style={[styles.bottomBar, {
      width: Math.min(phone ? 460 : Math.max(380, Math.min(460, width * .36)), width - insets.left - insets.right - 40),
      bottom: insets.bottom + (phone ? 8 : 24), padding: phone ? 3 : 4, gap: phone ? 3 : 5,
      borderRadius: phone ? 24 : 26, backgroundColor: theme.background, borderColor: theme.gold,
    }]}>
      {GARDEN_FEATURES.filter(feature => ['events', 'friends', 'fairy', 'profile'].includes(feature.id)).map(navigationItem)}
    </View>
    {/* Nothing to say: no card, or its empty padding shows as a pale dot. */}
    {isGardenLoading || gardenError ? <View style={[styles.info, { top: insets.top + 8, left: insets.left + 8, maxWidth: Math.max(100, width - insets.left - insets.right - 100) }]}>
      {isGardenLoading ? <ActivityIndicator accessibilityLabel="Loading Garden" size="small" color="#365b42" /> : null}
      {gardenError ? <><Text accessibilityRole="alert" style={styles.label}>{gardenError}</Text>
        <Pressable accessibilityRole="button" onPress={() => void refreshGarden()}><Text style={styles.label}>{chinese ? '再试一次' : 'Try again'}</Text></Pressable></> : null}
    </View> : null}
    {paused ? null : <AiConsentPrompt onOpenChange={setAiPromptOpen} />}
    <GardenDock chinese={chinese} ownerId={ownerId} />
    {/* Refresh for a Garden that looks stuck. Like this whole layer it's gone while a flower is open or being
        planted or moved, and it also steps aside while a panel or card is open, so nothing unsaved is reloaded away. */}
    {!paused && !openFeature && !entryOpen && !bondOpen && !momentsOpen && !avatarsOpen && !isSaving ? <GardenRefreshButton chinese={chinese} /> : null}
    {ownerId ? <GardenNotices ownerId={ownerId} chinese={chinese} visible={phone ? 2 : 3} top={insets.top + (gardenError ? 92 : 10)} left={insets.left}
      maxWidth={Math.min(320, width - insets.left - insets.right - (width < 600 ? 150 : 190))} /> : null}
    <FairyEntryCard visible={entryOpen} locale={locale} closeness={closeness.summary} closenessOn={closeness.on === true}
      momentsOn={moments.enabled} momentsUnread={moments.unread} onClose={() => setEntryOpen(false)}
      onOpenMoments={() => { setEntryOpen(false); setMomentsHighlight(moments.unread); setMomentsOpen(true); }}
      onOpenBond={() => { setEntryOpen(false); setBondOpen(true); setEntryOpens(count => count + 1); }} />
    <OurBondPanel visible={bondOpen} locale={locale} summary={closeness.summary} loading={closeness.on === null}
      onClose={() => setBondOpen(false)} />
    {/* A new account's first avatar, then the level-up celebration once no panel is open. */}
    {ownerId ? <AvatarWelcome locale={locale} enabled={!paused} /> : null}
    {ownerId ? <BondLevelUp userId={ownerId} locale={locale} summary={closeness.on ? closeness.summary : null}
      paused={paused || entryOpen || bondOpen || momentsOpen || avatarsOpen || aiPromptOpen || teaOpen || Boolean(openFeature)} onChoose={() => setAvatarsOpen(true)} onOpenChange={setLevelUpOpen} /> : null}
    {/* Once after an update, last of all: what is new, and the way to its letter in the Mailbox. */}
    {ownerId && onOpenLetter ? <UpdateNotice userId={ownerId} locale={locale} onOpenLetter={onOpenLetter}
      paused={paused || isGardenLoading || entryOpen || bondOpen || momentsOpen || avatarsOpen || aiPromptOpen || levelUpOpen || teaOpen || Boolean(openFeature)} /> : null}
    {/* The day after a heavy Event: her one question, behind every other card. */}
    {ownerId ? <FollowUpCard key={ownerId} locale={locale}
      paused={paused || isGardenLoading || entryOpen || bondOpen || momentsOpen || avatarsOpen || aiPromptOpen || levelUpOpen || teaOpen || Boolean(openFeature)} /> : null}
    {/* Just out of class: her invitation to rest, last of all. */}
    {ownerId ? <ClassBreakCard key={`class-${ownerId}`} ownerId={ownerId} locale={locale}
      paused={paused || isGardenLoading || entryOpen || bondOpen || momentsOpen || avatarsOpen || aiPromptOpen || levelUpOpen || teaOpen || Boolean(openFeature)} /> : null}
    {/* From the Garden's tea table, once she has sat down. */}
    {ownerId && teaOpen ? <TeaTogether onClose={() => { setTeaOpen(false); gardenTeaOver(); }} /> : null}
    <AvatarCollection visible={avatarsOpen} locale={locale} onClose={() => setAvatarsOpen(false)} />
    <FairyMomentsPanel visible={momentsOpen} highlightNewest={momentsHighlight} onClose={leaveMoments}
      onFindFairy={() => { leaveMoments(); onFocusFairy?.(); }} />
    <FeatureOverlay feature={gardenFeature(openFeature)} onClose={() => setOpenFeature(undefined)} onGardenChanged={refreshGarden} onOpenSettings={() => setOpenFeature('settings')} />
  </View>;
}
const styles = StyleSheet.create({
  // Web gives every view z-index 0, so the Garden's own overlays (her speech bubble and treehouse
  // hint at 25, zoom and fairy buttons at 30) would otherwise cover the navigation when the camera
  // brings them to the bottom. The layer itself lets taps through (box-none).
  layer: { zIndex: 40 },
  bottomBar: { position: 'absolute', alignSelf: 'center', flexDirection: 'row', padding: 5, gap: 4,
    borderRadius: 26, backgroundColor: '#FAF5E8F5', borderWidth: 1, borderColor: '#D4BD85',
    boxShadow: '0 3px 12px #163D4020' },
  bottomItem: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 21, padding: 2, minHeight: 52, borderWidth: 1, borderColor: 'transparent' },
  bottomLabel: { fontFamily: 'serif', fontSize: 13, lineHeight: 17, color: '#254E46' },
  selected: { backgroundColor: '#D6E5DCD9', borderColor: '#C6A164' },
  label: { color: FEATURE_COLORS.ink, fontSize: 10, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: .7, transform: [{ scale: .96 }] },
  unread: { position: 'absolute', top: 0, right: -2, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, backgroundColor: '#E5735F' },
  // The Friends painting fills its square, so its dot sits just outside it.
  unreadBeside: { right: -11 },
  info: { position: 'absolute', alignSelf: 'center', gap: 5, maxWidth: 220,
    borderRadius: 14, padding: 8, backgroundColor: '#fffaf0e8' },
});
