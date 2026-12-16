import { useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { AVATAR_ART } from '../avatars/avatarArt';
import { avatarsChanged } from '../../services/avatars';
import { useAppLocale } from '../../services/locale';
import { claimMailGift, mailDelivery, subscribeMailbox } from '../../services/mailbox';
import { MAIL_GIFT_COPY } from './mailLetters';

const TREATS = require('@/assets/garden/pets/ring/feed.webp');
const GOLD = '#C9A96E';

// The gift inside a personal letter: what it holds, one button to open it, then what arrived.
// Reads the delivery from the mailbox store, so it updates even inside the memoized letter.
export function MailGiftCard({ letterId, ink, inkSoft }: { letterId: string; ink: string; inkSoft: string }) {
  const locale = useAppLocale();
  const copy = MAIL_GIFT_COPY[locale === 'zh-Hans' ? 'zh-Hans' : 'en'];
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
  const lines: { key: string; image: number; label: string }[] = [];
  if (delivery.claimed) {
    if (avatar && AVATAR_ART[avatar]) lines.push({ key: 'avatar', image: AVATAR_ART[avatar], label: copy.gotAvatar });
  } else if (gift.avatarTier) {
    lines.push({ key: 'avatar', image: AVATAR_ART[gift.avatarTier === 2 ? 'l2-01' : 'l1-02'] ?? TREATS, label: copy.avatar(gift.avatarTier) });
  }
  if (foods) lines.push({ key: 'foods', image: TREATS, label: copy.foods(foods) });
  return <View style={[styles.card, { borderColor: GOLD }]} accessible={false}>
    <Text style={[styles.title, { color: inkSoft }]}>✦ {delivery.claimed ? copy.claimed : copy.title} ✦</Text>
    {lines.map(line => <View key={line.key} style={styles.line} accessible accessibilityLabel={line.label}>
      <Image source={line.image} style={[styles.art, !delivery.claimed && line.key === 'avatar' && styles.veiled]} resizeMode="cover" accessible={false} />
      <Text style={[styles.label, { color: ink }]}>{line.label}</Text>
    </View>)}
    {delivery.claimed ? null : <Pressable accessibilityRole="button" accessibilityLabel={copy.claim} disabled={busy} onPress={() => void open()}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      {busy ? <ActivityIndicator color="#234A3F" accessibilityLabel={copy.claiming} /> : <Text style={styles.buttonText}>{copy.claim}</Text>}
    </Pressable>}
    {failed ? <Text accessibilityLiveRegion="polite" style={[styles.note, { color: inkSoft }]}>{copy.failed}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  card: { marginTop: 14, marginBottom: 6, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, gap: 8, alignItems: 'stretch' },
  title: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 14, textAlign: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  art: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: GOLD, backgroundColor: '#F2ECDD' },
  veiled: { opacity: 0.55 },
  label: { flex: 1, fontFamily: 'serif', fontSize: 15 },
  button: { marginTop: 4, alignSelf: 'center', minHeight: 44, minWidth: 160, paddingHorizontal: 22, borderRadius: 22, borderWidth: 1.5, borderColor: GOLD,
    backgroundColor: '#F2ECDD', alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: 'serif', fontSize: 16, color: '#234A3F' },
  pressed: { transform: [{ scale: 0.97 }] },
  note: { fontSize: 13, textAlign: 'center' },
});
