import { useEffect, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AVATAR_ART } from '../avatars/avatarArt';
import { avatarsChanged } from '../../services/avatars';
import { closenessChanged } from '../../services/fairyCloseness';
import { keepsakeArt } from '../bond/keepsakeArt';
import { lambsChanged } from '../../services/yearLambs';
import { LAMB_ART, LAMB_NAMES } from '../collection/lambArt';
import { useAppLocale } from '../../services/locale';
import { claimMailGift, mailDelivery, refreshMail, subscribeMailbox } from '../../services/mailbox';
import { HOLIDAY_NAMES, STAMP_ART, holidayPiece } from './holidayArt';
import { HOLIDAY_TASKS, MAIL_GIFT_COPY } from './mailLetters';

const TREATS = require('@/assets/garden/pets/ring/feed.webp');
const GOLD = '#C9A96E';
const PET_NAMES = { en: { puppy: 'the golden puppy', maltese: 'the Maltese' }, 'zh-Hans': { puppy: '小金毛', maltese: '马尔济斯' } } as const;

// The gift inside a personal letter: what it holds, one button to open it, then what arrived.
// Reads the delivery from the mailbox store, so it updates even inside the memoized letter.
export function MailGiftCard({ letterId, ink, inkSoft }: { letterId: string; ink: string; inkSoft: string }) {
  const locale = useAppLocale();
  const lang = locale === 'zh-Hans' ? 'zh-Hans' : 'en';
  const copy = MAIL_GIFT_COPY[lang];
  const delivery = useSyncExternalStore(subscribeMailbox, () => mailDelivery(letterId), () => mailDelivery(letterId));
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  // A holiday letter's small tasks may have been done since the letters were last loaded.
  const waiting = Boolean(delivery?.tasks);
  useEffect(() => { if (waiting) void refreshMail(); }, [letterId, waiting]);
  if (!delivery?.gift) return null;
  const { gift, granted, tasks } = delivery;
  const ready = Boolean(tasks && tasks.done.length >= tasks.needed);
  const avatar = granted?.avatar ?? null;
  const foods = delivery.claimed ? granted?.foods.length ?? 0 : gift.foods ?? 0;
  const open = async () => {
    setBusy(true); setFailed(false);
    try { const result = await claimMailGift(letterId); if (result.granted?.avatar) avatarsChanged(); if (result.granted?.keepsake) closenessChanged(); if (result.granted?.lamb) lambsChanged(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  };
  // Like a game mail's attachments: small slots with a count, one claim button, at the letter's foot.
  const slots: { key: string; image: number; label: string; count?: number; fit: 'cover' | 'contain'; veiled?: boolean; waiting?: boolean; mystery?: boolean }[] = [];
  const stamp = delivery.claimed ? granted?.stamp : gift.stamp;
  if (stamp && STAMP_ART[stamp]) slots.push({ key: 'stamp', image: STAMP_ART[stamp], fit: 'contain', label: copy.stamp(HOLIDAY_NAMES[lang][stamp]) });
  const pieces = (delivery.claimed && !tasks ? granted?.pieces : gift.pieces) ?? [];
  // Still to be earned: shown pale, without a tick.
  const earning = Boolean(tasks && !(ready && !delivery.claimed));
  for (const piece of pieces) {
    const info = holidayPiece(piece);
    if (info) slots.push({ key: `piece-${piece.petId}-${piece.id}`, image: info.art, fit: 'contain', veiled: earning, waiting: Boolean(tasks && delivery.claimed), label: copy.piece(info.name[lang], PET_NAMES[lang][piece.petId]) });
  }
  if (delivery.claimed) {
    if (avatar && AVATAR_ART[avatar]) slots.push({ key: 'avatar', image: AVATAR_ART[avatar], fit: 'cover', label: copy.gotAvatar });
  } else if (gift.avatarTier) {
    slots.push({ key: 'avatar', image: AVATAR_ART[gift.avatarTier === 2 ? 'l2-01' : 'l1-02'] ?? TREATS, fit: 'cover', veiled: true, label: copy.avatar(gift.avatarTier) });
  }
  const kept = delivery.claimed ? delivery.keepsake : undefined;
  if (kept || (!delivery.claimed && gift.keepsake)) {
    slots.push({ key: 'keepsake', image: keepsakeArt(kept?.id ?? 'star-candy-jar') ?? TREATS, fit: 'contain', veiled: !kept, label: kept?.name[lang] ?? copy.keepsake });
  }
  const lamb = delivery.claimed ? granted?.lamb : null;
  if (lamb && LAMB_ART[lamb]) slots.push({ key: 'lamb', image: LAMB_ART[lamb], fit: 'contain', label: LAMB_NAMES[lang][lamb] });
  // Which lamb it is stays a surprise until the gift is opened.
  else if (!delivery.claimed && gift.lamb) slots.push({ key: 'lamb', image: LAMB_ART.white, fit: 'contain', veiled: true, mystery: true, label: copy.lamb });
  if (foods) slots.push({ key: 'foods', image: TREATS, fit: 'cover', count: foods, label: copy.foods(foods) });
  return <View style={styles.wrap} accessible={false}>
    <View style={[styles.rule, { backgroundColor: GOLD }]} />
    <Text style={[styles.title, { color: inkSoft }]}>{delivery.claimed ? copy.claimed : copy.title}</Text>
    <View style={styles.row}>
      {slots.map(slot => <View key={slot.key} style={[styles.slot, delivery.claimed && !slot.waiting && styles.slotDone]} accessible accessibilityLabel={slot.label}>
        <Image source={slot.image} style={[styles.art, slot.veiled && styles.veiled]} resizeMode={slot.fit} accessible={false} />
        {slot.mystery ? <Text style={styles.mystery}>?</Text> : null}
        {slot.count ? <Text style={styles.count}>×{slot.count}</Text> : null}
        {delivery.claimed && !slot.waiting ? <View style={styles.tick}><Text style={styles.tickText}>✓</Text></View> : null}
      </View>)}
      {delivery.claimed && !ready ? null : <Pressable accessibilityRole="button" accessibilityLabel={delivery.claimed ? copy.claimOutfits : copy.claim} disabled={busy} onPress={() => void open()} hitSlop={6}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        {busy ? <ActivityIndicator size="small" color="#234A3F" accessibilityLabel={copy.claiming} /> : <Text style={styles.buttonText}>{delivery.claimed ? copy.claimOutfits : copy.claim}</Text>}
      </Pressable>}
    </View>
    {tasks ? <View style={styles.tasks} testID="holiday-tasks">
      <Text style={[styles.note, { color: ink }]}>{ready ? copy.tasksReady : tasks.open ? copy.tasksTitle(tasks.done.length, tasks.needed, copy.day(tasks.until)) : copy.tasksOver}</Text>
      {ready || tasks.open ? HOLIDAY_TASKS.map(task => {
        const did = tasks.done.includes(task);
        return <View key={task} style={styles.task} accessible accessibilityLabel={`${copy.tasks[task]}${did ? `, ${copy.taskDone}` : ''}`}>
          <View style={[styles.box, did && styles.boxDone]}>{did ? <Text style={styles.tickText}>✓</Text> : null}</View>
          <Text style={[styles.taskText, { color: did ? inkSoft : ink }]}>{copy.tasks[task]}</Text>
        </View>;
      }) : null}
    </View> : null}
    {pieces.length ? <Text style={[styles.note, { color: inkSoft }]}>{pieces.some(piece => holidayPiece(piece)?.wearable) ? copy.wearable : copy.notWearable}</Text> : null}
    {/* The keepsake is a surprise until the gift is opened: then its name and PPL's note, as at a check-in. */}
    {kept ? <Text testID="mail-keepsake" style={[styles.keepsake, { color: ink }]}>{lang === 'zh-Hans' ? `「${kept.name[lang]}」${kept.note[lang]}` : `${kept.name[lang]}: “${kept.note[lang]}”`}</Text> : null}
    {kept ? <Text style={[styles.note, { color: inkSoft }]}>{copy.gotKeepsake}</Text> : null}
    {lamb && LAMB_ART[lamb] ? <Text testID="mail-lamb" style={[styles.note, { color: inkSoft }]}>{copy.gotLamb(LAMB_NAMES[lang][lamb])}</Text> : null}
    {failed ? <Text accessibilityLiveRegion="polite" style={[styles.note, { color: inkSoft }]}>{copy.failed}</Text> : null}
  </View>;
}

const SLOT = 40;
const styles = StyleSheet.create({
  // The team's letters have no tucked corner card (ExpandedLetter), so the row sits close to the foot.
  wrap: { marginTop: 4, marginBottom: 18, gap: 6 },
  rule: { height: StyleSheet.hairlineWidth, opacity: 0.6, marginBottom: 2 },
  title: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  slot: { width: SLOT, height: SLOT, borderRadius: 8, borderWidth: 1, borderColor: GOLD, backgroundColor: '#F2ECDD', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  slotDone: { opacity: 0.75 },
  art: { width: SLOT - 6, height: SLOT - 6, borderRadius: 5 },
  veiled: { opacity: 0.55 },
  count: { position: 'absolute', right: 2, bottom: 0, fontSize: 10, fontWeight: '700', color: '#3B2A14', textShadowColor: '#FFF8E8', textShadowRadius: 2 },
  mystery: { position: 'absolute', fontFamily: 'serif', fontSize: 20, fontWeight: '700', color: '#3B2A14', textShadowColor: '#FFF8E8', textShadowRadius: 4 },
  tick: { position: 'absolute', right: 1, top: 1, width: 14, height: 14, borderRadius: 7, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  tickText: { color: '#FFFFFF', fontSize: 9, fontWeight: '700', lineHeight: 12 },
  button: { marginLeft: 4, minHeight: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: GOLD,
    backgroundColor: '#F2ECDD', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'serif', fontSize: 14, color: '#234A3F' },
  pressed: { transform: [{ scale: 0.97 }] },
  note: { fontSize: 11 },
  keepsake: { fontFamily: 'serif', fontSize: 14, lineHeight: 21 },
  tasks: { gap: 4, marginTop: 2 },
  task: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  box: { width: 15, height: 15, borderRadius: 8, borderWidth: 1, borderColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  boxDone: { backgroundColor: GOLD },
  taskText: { fontFamily: 'serif', fontSize: 13 },
});
