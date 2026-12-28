import { KEYBOARD_BEHAVIOR } from '../keyboardPadding';
import { AccountRecoverySettings, SignOutButton } from './AccountRecovery';
import { dispatchOnboarding } from '../onboarding/onboardingSignals';
import { onboardingScrollHandler, onboardingTarget, registerOnboardingScroller } from '../onboarding/onboardingTargets';
import { devVariant } from '../../services/deviceReset';
import { DeviceResetButton } from './DeviceReset';
import { PrivacyAndSupport } from './PrivacyAndSupport';
import { RedeemCodeChip } from './RedeemCodeSettings';
import { AiPrivacySettings } from './AiPrivacySettings';
import { ReportLanguageSettings } from './ReportLanguageSettings';
import { usePanelTheme, type PanelTheme } from './PanelTheme';
import { useEffect, useRef, useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../services/auth';
import type { GARDEN_FEATURES } from '../../services/featureCatalog';
import { EventsPanel } from './EventsPanel';
import { EventIllustration } from './EventIllustration';
import { FriendsPanel } from './FriendsPanel';
import { GardenPrivacySettings } from './GardenPrivacySettings';
import { GardenWeatherSettings } from './GardenWeatherSettings';
import { VipSettings } from './VipMembership';
import { FEATURE_COLORS as colors, FeatureSection, StatusChip, ui } from './FeatureUI';
import { AvatarCollection } from '../avatars/AvatarCollection';
import { avatarCopy } from '../avatars/avatarCopy';
import { useAvatarCollection } from '../../services/avatars';
import { useYearLambs } from '../../services/yearLambs';
import { useCollectionAlertsSnapshot } from '../../services/collectionAlerts';
import { UserAvatar } from '../avatars/UserAvatar';
import { momentLocale } from '../moments/momentFormat';
import { timezoneLabel } from '../../services/timezoneLabel';
import { subscribeUserRealtime, userRealtimeConnected } from '../../services/userRealtime';
import { useAppLocale, type AppLocale } from '../../services/locale';
import { MODAL_ORIENTATIONS } from '../../constants/orientation';
import { useUprightWidth } from '../../hooks/uprightWidth';

type Feature = typeof GARDEN_FEATURES[number];
// Panel names in the app language (the catalog keeps the English ids).
export const FEATURE_LABELS: Record<AppLocale, Record<string, string>> = {
  en: { garden: 'Garden', events: 'Events', friends: 'Friends', fairy: 'Fairy', profile: 'Me', settings: 'Me', daily: 'Daily', visit: 'Visit', weekly: 'Weekly', monthly: 'Monthly' },
  'zh-Hans': { garden: '花园', events: '事件', friends: '朋友', fairy: '小花仙', profile: '我', settings: '我', daily: '每日', visit: '拜访', weekly: '周报', monthly: '月报' },
};
const OVERLAY_COPY = {
  en: { close: 'Close',
    ai: 'AI & privacy', language: 'Language', background: 'Background', light: 'Light background', signOut: 'Sign out', signingOut: 'Signing out…',
    signOutFailed: 'Unable to sign out. Please try again.', eventsIntro: 'What is an Event?', none: 'No actions are available here yet.', account404: 'PetalPal account' },
  'zh-Hans': { close: '关闭',
    ai: 'AI 与隐私', language: '语言', background: '背景', light: '浅色背景', signOut: '退出登录', signingOut: '正在退出…',
    signOutFailed: '退出失败，请再试一次。', eventsIntro: '什么是事件？', none: '这里暂时还没有可以操作的内容。', account404: 'PetalPal 账号' },
};
const messagesZh: Record<string, [string, string]> = {
  daily: ['每天开一朵花', '每日签到正在接入中。你已经种下的花会一直留在花园里。'],
  visit: ['一起去走走', '花园拜访正在接入中。你可以先照顾自己的花园。'],
  fairy: ['花园里的小伙伴', '小花仙的功能正在接入中。她会一直待在你的花园里。'],
  weekly: ['温柔回看这一周', '周报正在接入中。先继续记录生活里的小事吧。'],
  monthly: ['一个月的小花', '月报暂时还不能用。你保存的事件都还在花园里。'],
};
const messages: Record<string, [string, string]> = {
  daily: ['A moment for your daily bloom', 'Daily check-ins are being connected. Your existing flowers stay in your Garden.'],
  visit: ['A little journey, together', 'Garden visits are being connected. You can keep tending your own Garden for now.'],
  fairy: ['A companion for your Garden', 'Fairy features are being connected. Your Garden companion stays just where it belongs.'],
  weekly: ['Your week, gently reflected', 'Weekly reflections are being connected. Keep collecting your everyday moments.'],
  monthly: ['A month of little blooms', 'Monthly reflections are not available yet. Your saved Events remain in your Garden.'],
};

// Only the temporary shell owns the modal. Garden stays mounted underneath it.
export function FeatureOverlay({ feature, onClose, onGardenChanged, onOpenSettings }: {
  feature: Feature | undefined; onClose: () => void; onGardenChanged?: () => void; onOpenSettings?: () => void;
}) {
  const { theme, light } = usePanelTheme();
  const styles = createStyles(theme);
  const { height } = useWindowDimensions();
  const panelWidth = useUprightWidth(feature?.id === 'events' ? 680 : 440, 12);
  const insets = useSafeAreaInsets();
  const [addingFriend, setAddingFriend] = useState(false);
  // The ⓘ beside the Events title unfolds what an Event is.
  const [eventsIntro, setEventsIntro] = useState(false);
  const scroller = useRef<ScrollView>(null), contentHeight = useRef(0);
  // Her reply to a saved Event is what comes into view; the flower and Plant follow below it.
  const replyAt = useRef<number | null>(null);
  const showReply = (y: number | null) => {
    if (replyAt.current === y) return;
    replyAt.current = y;
    if (y === null) return;
    setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, y - 4), animated: true }), 80);
  };
  const locale = useAppLocale();
  const closeLabel = OVERLAY_COPY[locale].close;
  // eslint-disable-next-line react-hooks/set-state-in-effect -- another panel starts without the add-friend and Events intro states, with its measured height
  useEffect(() => { setAddingFriend(false); setEventsIntro(false); contentHeight.current = 0; replyAt.current = null; }, [feature?.id]);
  // The first-time tour follows the Events and Friends panels opening and closing.
  useEffect(() => {
    const id = feature?.id;
    if (id !== 'events' && id !== 'friends') return;
    dispatchOnboarding({ type: 'featureOpened', feature: id });
    const unregister = registerOnboardingScroller('panel', scroller);
    return () => { unregister(); dispatchOnboarding({ type: 'featureClosed', feature: id }); };
  }, [feature?.id]);
  if (!feature) return null;
  const title = FEATURE_LABELS[locale][feature.id] ?? feature.label;
  return <Modal supportedOrientations={MODAL_ORIENTATIONS} transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={styles.overlay}>
      {/* A tap anywhere around the panel closes it, like the × does. */}
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={[StyleSheet.absoluteFill, styles.backdrop]} />
      <View accessibilityViewIsModal accessibilityLabel={title}
        style={[styles.panel, feature.id === 'friends' && styles.friendsPanel, feature.id === 'events' && styles.eventsPanel, feature.id === 'friends' && light && styles.friendsLightPanel, { width: panelWidth, maxHeight: Math.max(180, height - insets.top - insets.bottom - 24) }]}>
        {feature.id !== 'friends' ? <><View style={styles.accent}><View style={[styles.tealAccent, feature.id === 'events' && styles.eventsAccent]} /><View style={[styles.purpleAccent, feature.id === 'events' && styles.eventsGold]} /></View>
        <View style={[styles.header, feature.id === 'events' && styles.eventsHeader]}>
          {feature.id === 'events' ? <EventIllustration index={0} size={panelWidth > 576 ? 82 : 52} /> : <View style={styles.icon}><SymbolView name={feature.icon} size={25} tintColor={colors.ink} /></View>}
          <View style={styles.heading}>
            <View style={styles.titleRow}>
              <Text accessibilityRole="header" style={[ui.title, { color: theme.text }, feature.id === 'events' && styles.eventsTitle]}>{title}</Text>
              {feature.id === 'events' ? <Pressable accessibilityRole="button" accessibilityLabel={OVERLAY_COPY[locale].eventsIntro}
                accessibilityState={{ expanded: eventsIntro }} hitSlop={10} onPress={() => setEventsIntro(open => !open)}
                style={({ pressed }) => [styles.info, eventsIntro && styles.infoOpen, pressed && ui.pressed]}>
                <Text style={[styles.infoText, eventsIntro && { color: '#1E4F4C' }]}>i</Text>
              </Pressable> : null}
            </View>
            {feature.id === 'events' || feature.id === 'profile' || feature.id === 'settings' ? null : <StatusChip status={feature.status} />}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
            style={({ pressed }) => [styles.close, feature.id === 'events' && styles.eventsClose, pressed && ui.pressed]}>
            <Text style={[styles.closeText, feature.id === 'events' && { color: '#FFF6DF' }]}>×</Text>
          </Pressable>
        </View>
        </> : null}
        <ScrollView ref={scroller} onScroll={onboardingScrollHandler('panel')} scrollEventThrottle={32} onContentSizeChange={(_width, height) => {
          // A saved Event's flower appears below the fold: bring it, its share switch and Plant into view.
          if (feature.id === 'events' && replyAt.current == null && contentHeight.current && height - contentHeight.current > 120) scroller.current?.scrollToEnd({ animated: true });
          contentHeight.current = height;
        }} style={[styles.scroll, feature.id === 'events' && styles.eventsScroll]} contentContainerStyle={[styles.content, feature.id === 'events' && styles.eventsContent]} keyboardShouldPersistTaps="handled">
          <FeatureContent key={feature.id} feature={feature} onClose={onClose} onGardenChanged={onGardenChanged} onOpenSettings={onOpenSettings} eventsIntro={eventsIntro} onReplyAt={showReply}
            addingFriend={addingFriend} onAddFriend={() => setAddingFriend(true)} onCloseAddFriend={() => setAddingFriend(false)} />
        </ScrollView>
        {feature.id === 'friends' ? <View {...onboardingTarget('friends.return')} style={styles.floatingClose}><Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
          style={({ pressed }) => [styles.close, styles.floatingCloseButton, pressed && ui.pressed]}>
          <Text style={styles.closeText}>×</Text>
        </Pressable></View> : null}
      </View>
    </KeyboardAvoidingView>
    {feature.id === 'events' || feature.id === 'friends' ? <TourPanelLayer surface={feature.id} /> : null}
  </Modal>;
}

function FeatureContent({ feature, onClose, onGardenChanged, onOpenSettings, eventsIntro = false, onReplyAt, addingFriend, onAddFriend, onCloseAddFriend }: {
  feature: Feature; onClose: () => void; onGardenChanged?: () => void; onOpenSettings?: () => void; eventsIntro?: boolean; onReplyAt?: (y: number | null) => void;
  addingFriend?: boolean; onAddFriend?: () => void; onCloseAddFriend?: () => void;
}) {
  const { theme, light, loading, error: themeError, setLight } = usePanelTheme();
  const styles = createStyles(theme);
  const { session, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const locale = useAppLocale();
  const copy = OVERLAY_COPY[locale];
  if (feature.id === 'events') return <EventsPanel onClose={onClose} onGardenChanged={onGardenChanged} introOpen={eventsIntro} onReplyAt={onReplyAt} />;
  if (feature.id === 'friends') return <FriendsPanel key={session?.user.id} addingFriend={addingFriend}
    onAddFriend={onAddFriend} onCloseAddFriend={onCloseAddFriend} onClose={onClose} />;
  // Me: the profile and every setting on one page (no separate Settings step).
  if (feature.id === 'profile' || feature.id === 'settings') return <View style={ui.body}>
    <ProfileHero theme={theme} />
    <VipSettings key={`vip-${session?.user.id}`} />
    <FeatureSection title={copy.language}>
      <ReportLanguageSettings key={session?.user.id} />
    </FeatureSection>
    {/* Folded under its arrow, so what comes after it is not a long scroll away. */}
    <FeatureSection>
      <Pressable testID="ai-privacy-toggle" accessibilityRole="button" accessibilityLabel={copy.ai} accessibilityState={{ expanded: aiOpen }} onPress={() => setAiOpen(open => !open)}
        style={({ pressed }) => [ui.row, styles.fold, pressed && { opacity: .6 }]}>
        <Text style={[ui.sectionTitle, { color: theme.text, flex: 1 }]}>{copy.ai}</Text>
        <Text style={[ui.linkText, { color: theme.muted }]}>{aiOpen ? '⌄' : '›'}</Text>
      </Pressable>
      {aiOpen ? <AiPrivacySettings key={session?.user.id} /> : null}
    </FeatureSection>
    <FeatureSection title={copy.background}>
      <View style={ui.row}>
        <Text style={[ui.text, { color: theme.text, flex: 1 }]}>{copy.light}</Text>
        <Switch accessibilityLabel={copy.light} value={light} disabled={loading}
          onValueChange={value => void setLight(value)} trackColor={{ false: '#64776E', true: '#5AA4AB' }} />
      </View>
      {themeError ? <Text accessibilityRole="alert" style={[ui.caption, { color: theme.text }]}>{themeError}</Text> : null}
    </FeatureSection>
    <GardenPrivacySettings key={session?.user.id} />
    <GardenWeatherSettings key={`weather-${session?.user.id}`} />
    <PrivacyAndSupport account onLeave={onClose} key={`support-${session?.user.id}`} />
    {error ? <Text accessibilityRole="alert" style={[ui.text, { color: theme.text }]}>{error}</Text> : null}
    <AccountRecoverySettings key={`recovery-${session?.user.id}`} />
    <SignOutButton title={busy ? copy.signingOut : copy.signOut} disabled={busy} onSignOut={async () => {
      setBusy(true); setError('');
      try { await logout(); onClose(); }
      catch { setError(copy.signOutFailed); }
      finally { setBusy(false); }
    }} />
    {devVariant ? <DeviceResetButton /> : null}
  </View>;
  const message = (locale === 'zh-Hans' ? messagesZh : messages)[feature.id]
    || (locale === 'zh-Hans' ? ['花园里的新角落', '这个功能暂时还不能用。'] : ['A new corner of your Garden', 'This feature is not available yet.']);
  return <View style={styles.empty}>
    <View style={styles.orbit}>
      <View style={styles.orbitDot} />
      <SymbolView name={feature.icon} size={42} tintColor={colors.ink} />
    </View>
    <Text style={[ui.title, { color: theme.text }, styles.center]}>{message[0]}</Text>
    <Text style={[ui.text, { color: theme.text }, styles.center]}>{message[1]}</Text>
    <Text style={[ui.caption, { color: theme.text }, styles.center]}>{copy.none}</Text>
  </View>;
}

const PROFILE_COPY = {
  en: { change: 'Change avatar', title: 'Choose your avatar', option: (n: number) => `Avatar ${n}`, close: 'Close',
    failed: 'Your avatar was not saved. Please try again.', beta: 'Early gardener', betaHint: 'One of the first to grow a PetalPal garden',
    online: 'Online', offline: 'Offline' },
  'zh-Hans': { change: '更换头像', title: '选择你的头像', option: (n: number) => `头像 ${n}`, close: '关闭',
    failed: '头像没有保存成功，请再试一次。', beta: '首批花园主', betaHint: '最早种下 PetalPal 花园的人之一',
    online: '在线', offline: '离线' },
};

// Your avatar (tap to choose from the avatar library), name and time zone.
function ProfileHero({ theme }: { theme: PanelTheme }) {
  const styles = createStyles(theme);
  const { session, experience } = useAuth();
  const profile = experience?.user || session?.user;
  const locale = momentLocale(experience?.user.preferredLocale);
  const copy = PROFILE_COPY[locale];
  const [choosing, setChoosing] = useState(false);
  const words = avatarCopy(locale);
  const { collection: avatars } = useAvatarCollection(Boolean(profile));
  const { state: lambs } = useYearLambs(Boolean(profile));
  const alerts = useCollectionAlertsSnapshot();
  // Online is what friends see: this device's live connection to the owner's user room.
  const [online, setOnline] = useState(userRealtimeConnected());
  useEffect(() => subscribeUserRealtime({ connection: setOnline }), []);
  return <View style={styles.profileHero}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.change} disabled={!profile}
      onPress={() => setChoosing(true)} style={({ pressed }) => [pressed && ui.pressed]}>
      <UserAvatar avatar={profile?.avatar} frame={lambs?.frame.worn ? lambs.frame.id : null} size={76} style={styles.avatar} fallback="○" />
      <View style={styles.avatarEdit}><SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={13} tintColor={colors.ink} /></View>
      <View testID="profile-presence-dot" style={[styles.presenceDot, { backgroundColor: online ? '#7FB77E' : '#9AA79F' }]} />
    </Pressable>
    <Text style={[ui.title, { color: theme.text }]}>{profile?.name || OVERLAY_COPY[locale].account404}</Text>
    <Text testID="profile-presence" style={[ui.caption, { color: online ? '#4F8A4E' : theme.muted }]}>{online ? '● ' : '○ '}{online ? copy.online : copy.offline}</Text>
    <View style={styles.badges}>
      {experience?.user.betaTester ? <View accessibilityLabel={`${copy.beta}. ${copy.betaHint}`} style={styles.betaBadge}>
        <Text style={styles.betaText}>✿ {copy.beta}</Text></View> : null}
      {/* Web only. Not on iOS: App Review 3.1.1 allows no unlocks outside In-App Purchase, and its gift is not made yet (2.1).
          Not on Android either: Google Play's Payments policy has the same rule, and Android matches the released iOS app. */}
      {Platform.OS === 'web' ? <RedeemCodeChip /> : null}
    </View>
    <Text style={[ui.caption, { color: theme.muted }]}>{timezoneLabel(profile?.timezone, locale)}</Text>
    {/* Me → My avatars (Avatar System V1.0): how many are owned and what waits, the same screen as Collection. */}
    <Pressable testID="me-my-avatars" accessibilityRole="button" disabled={!profile} onPress={() => setChoosing(true)}
      accessibilityLabel={`${words.entry}${avatars ? `, ${words.entryCount(avatars.owned.length, avatars.total)}` : ''}${avatars?.ready ? `, ${words.entryPending(avatars.ready)}` : alerts.newAvatars.length ? `, ${words.isNew}` : ''}`}
      style={({ pressed }) => [styles.myAvatars, pressed && ui.pressed]}>
      <Text style={[styles.myAvatarsText, { color: theme.text }]}>✦ {words.entry}</Text>
      {avatars?.ready ? <Text style={styles.myAvatarsBadge}>{words.entryPending(avatars.ready)}</Text>
        : alerts.newAvatars.length ? <Text style={[styles.myAvatarsBadge, styles.myAvatarsNew]}>{words.isNew}</Text> : null}
      <Text style={[ui.caption, { color: theme.muted }]}>{avatars ? words.entryCount(avatars.owned.length, avatars.total) : ''} ›</Text>
    </Pressable>
    {/* The avatar collection: wear an owned avatar, or unlock one with a Fairy Bond reward. */}
    <AvatarCollection visible={choosing} locale={locale} onClose={() => setChoosing(false)} />
  </View>;
}

const createStyles = (theme: PanelTheme) => StyleSheet.create({
  eventsPanel: { padding: 9, backgroundColor: '#528F83', borderColor: '#D4BD85', borderWidth: 2, borderRadius: 32, boxShadow: 'inset 0 0 0 2px #A5C6AC, 0 12px 30px #163D4050' },
  eventsHeader: { backgroundColor: theme.background, borderBottomWidth: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 14, paddingVertical: 12 },
  eventsTitle: { fontFamily: 'serif', fontSize: 27, fontWeight: '600', color: theme.text },
  eventsClose: { backgroundColor: '#286F70', borderRadius: 24, borderWidth: 2, borderColor: '#CBB27C', boxShadow: 'inset 0 0 0 2px #9DBFAB' },
  eventsAccent: { backgroundColor: '#528F83' }, eventsGold: { backgroundColor: '#528F83' },
  eventsScroll: { backgroundColor: theme.background },
  eventsContent: { padding: 16, paddingTop: 4 },
  friendsLightPanel: { borderRadius: 32, borderColor: theme.gold, boxShadow: `inset 0 0 0 2px ${theme.inset}, 0 12px 30px #163D4050` },
  friendsPanel: { backgroundColor: theme.background, borderColor: '#C6A164', borderWidth: 2, borderRadius: 24, boxShadow: 'inset 0 0 0 4px #244E45, 0 14px 48px #001F2860' },
  floatingClose: { position: 'absolute', top: 12, right: 12, zIndex: 2 },
  floatingCloseButton: { borderWidth: 1, borderColor: theme.gold },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 },
  backdrop: { backgroundColor: '#00000045' },
  panel: { flexShrink: 1, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: '#5AA4AB70',
    backgroundColor: theme.background, boxShadow: '0 14px 48px rgba(37,60,64,0.2)', elevation: 12 },
  accent: { height: 4, flexDirection: 'row' },
  tealAccent: { flex: 2, backgroundColor: colors.primary }, purpleAccent: { flex: 1, backgroundColor: colors.secondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderBottomWidth: 1, borderColor: colors.line },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tealWash },
  heading: { flex: 1, gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  info: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9C48F', marginTop: 2 },
  infoOpen: { backgroundColor: '#E8D7A8' },
  infoText: { fontFamily: 'Georgia', fontStyle: 'italic', fontWeight: '700', fontSize: 11, lineHeight: 13, color: '#F2E3B8' },
  close: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.purpleWash },
  closeText: { fontSize: 28, lineHeight: 32, color: theme.text },
  scroll: { flexShrink: 1 }, content: { padding: 20 },
  empty: { alignItems: 'center', paddingVertical: 22, gap: 18 },
  center: { textAlign: 'center' },
  orbit: { width: 96, height: 96, borderRadius: 36, justifyContent: 'center', alignItems: 'center',
    backgroundColor: colors.tealWash, borderWidth: 1, borderColor: colors.line },
  orbitDot: { position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.secondary },
  fold: { minHeight: 32 },
  profileHero: { alignItems: 'center', gap: 10 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  myAvatars: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: theme.gold },
  myAvatarsText: { fontFamily: 'serif', fontSize: 15 },
  myAvatarsBadge: { overflow: 'hidden', paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, fontSize: 10, fontWeight: '600', color: '#FFFFFF', backgroundColor: '#E2554B' },
  myAvatarsNew: { backgroundColor: '#7E62AE' },
  betaBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1, borderColor: '#C9A95C', backgroundColor: '#F6EBCB' },
  betaText: { fontSize: 12, fontWeight: '600', letterSpacing: 0.4, color: '#7A5A1E' },
  avatar: { backgroundColor: colors.purpleWash, borderWidth: 2, borderColor: colors.secondary },
  avatarEdit: { position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.tealWash, borderWidth: 1, borderColor: colors.line },
  presenceDot: { position: 'absolute', right: 2, top: 2, width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: theme.background },
});

// The first-time tour's layer for this panel, drawn inside the panel's own modal (loaded on use).
function TourPanelLayer({ surface }: { surface: 'events' | 'friends' }) {
  const { OnboardingPanelLayer } = require('../onboarding/OnboardingStepView') as typeof import('../onboarding/OnboardingStepView');
  return <OnboardingPanelLayer surface={surface} />;
}
