import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AVATAR_ART } from '../avatars/avatarArt';
import { avatarsChanged } from '../../services/avatars';
import { useAppLocale } from '../../services/locale';
import { claimMailGift, mailDelivery, subscribeMailbox } from '../../services/mailbox';
import { HOLIDAY_NAMES, STAMP_ART, holidayPiece } from './holidayArt';
import { MAIL_GIFT_COPY } from './mailLetters';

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
  if (!delivery?.gift) return null;
  const { gift, granted } = delivery;
  const avatar = granted?.avatar ?? null;
  const foods = delivery.claimed ? granted?.foods.length ?? 0 : gift.foods ?? 0;
  const open = async () => {
    setBusy(true); setFailed(false);
    try { const result = await claimMailGift(letterId); if (result.granted?.avatar) avatarsChanged(); }
    catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const lines: { key: string; image: number; label: string; square?: boolean }[] = [];
  const stamp = delivery.claimed ? granted?.stamp : gift.stamp;
  if (stamp && STAMP_ART[stamp]) lines.push({ key: 'stamp', image: STAMP_ART[stamp], square: true,
    label: delivery.claimed ? `${copy.stamp(HOLIDAY_NAMES[lang][stamp])} · ${copy.gotStamp}` : copy.stamp(HOLIDAY_NAMES[lang][stamp]) });
  const pieces = (delivery.claimed ? granted?.pieces : gift.pieces) ?? [];
  for (const piece of pieces) {
    const info = holidayPiece(piece);
    if (info) lines.push({ key: `piece-${piece.petId}-${piece.id}`, image: info.art, label: copy.piece(info.name[lang], PET_NAMES[lang][piece.petId]) });
  }
  if (delivery.claimed) {
    if (avatar && AVATAR_ART[avatar]) lines.push({ key: 'avatar', image: AVATAR_ART[avatar], label: copy.gotAvatar });
  } else if (gift.avatarTier) {
    lines.push({ key: 'avatar', image: AVATAR_ART[gift.avatarTier === 2 ? 'l2-01' : 'l1-02'] ?? TREATS, label: copy.avatar(gift.avatarTier) });
  }
  if (foods) lines.push({ key: 'foods', image: TREATS, label: copy.foods(foods) });
  return <View style={[styles.card, { borderColor: GOLD }]} accessible={false}>
    <Text style={[styles.title, { color: inkSoft }]}>✦ {delivery.claimed ? copy.claimed : copy.title} ✦</Text>
    {lines.map(line => <View key={line.key} style={styles.line} accessible accessibilityLabel={line.label}>
      <Image source={line.image} style={[styles.art, line.square && styles.stamp, !delivery.claimed && line.key === 'avatar' && styles.veiled]}
        resizeMode={line.square || line.key.startsWith('piece') ? 'contain' : 'cover'} accessible={false} />
      <Text style={[styles.label, { color: ink }]}>{line.label}</Text>
    </View>)}
    {delivery.claimed ? null : <Pressable accessibilityRole="button" accessibilityLabel={copy.claim} disabled={busy} onPress={() => void open()}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      {busy ? <ActivityIndicator color="#234A3F" accessibilityLabel={copy.claiming} /> : <Text style={styles.buttonText}>{copy.claim}</Text>}
    </Pressable>}
    {pieces.length ? <Text style={[styles.note, { color: inkSoft }]}>{copy.notWearable}</Text> : null}
    {failed ? <Text accessibilityLiveRegion="polite" style={[styles.note, { color: inkSoft }]}>{copy.failed}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { marginTop: 14, marginBottom: 6, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, gap: 8, alignItems: 'stretch' },
  title: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  art: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: GOLD, backgroundColor: '#F2ECDD' },
  veiled: { opacity: 0.55 },
  stamp: { width: 44, height: 44, borderRadius: 0, borderWidth: 0, backgroundColor: 'transparent' },
  label: { flex: 1, fontFamily: 'serif', fontSize: 15 },
  button: { marginTop: 4, alignSelf: 'center', minHeight: 44, minWidth: 160, paddingHorizontal: 22, borderRadius: 22, borderWidth: 1.5, borderColor: GOLD,
    backgroundColor: '#F2ECDD', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'serif', fontSize: 16, color: '#234A3F' },
  pressed: { transform: [{ scale: 0.97 }] },
  note: { fontSize: 13, textAlign: 'center' },
});
