import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../services/auth';
import { useBondCelebrationHeld } from '../../services/avatars';
import { loadWeather } from '../../services/gardenWeather';
import { useAppLocale } from '../../services/locale';
import { turnOnWeather } from '../../services/weatherLocation';
import { usePanelTheme } from './PanelTheme';

// Asked once, when the Garden first opens for an account that has never chosen: the AI and, where the server has the live sky set up
// and it is not on yet, the Garden's weather, each on its own line with what is sent, to whom and what for (owner, 2026-12-30: together,
// but clear). One tap turns both on; the AI alone and "not now" are there too. From then on they stay as chosen until changed in Me.
// Both send something of the owner's to outside services, so neither ever turns on unseen: the server still accepts a grant only
// with the disclosure version it was shown, and the phone itself asks about location once more.
const COPY = {
  en: { title: 'Turn on PetalPal’s AI?', titleBoth: 'Turn on the AI and your sky?', ai: 'AI', body: 'To suggest feelings, let your fairy reply to what you write, write your Weekly and Monthly reflections and remember your Events, the text of your Events and the moods you choose are sent to Cloudflare Workers AI and to Anthropic (through Cloudflare AI Gateway). Journals and photos are never sent.',
    weather: 'Garden weather', weatherBody: 'When it rains or snows where you are, it does in your Garden too. This is not AI. Your approximate location is read once and kept only as an area of about 11 km, which is sent to MET Norway for the forecast. Friends see the weather, never the place. Your phone will ask you about location next.',
    note: 'You can turn it off any time in Me → AI & privacy.', noteBoth: 'You can turn each of them off any time in Me.', on: 'Turn on AI', both: 'Turn on both', onlyAi: 'Only the AI', off: 'Not now', failed: 'That didn’t save. Please try again.' },
  'zh-Hans': { title: '开启 PetalPal 的 AI 吗？', titleBoth: '开启 AI 和花园天气吗？', ai: 'AI', body: '为了给出情绪建议、让小花仙回应你写的事、写周报月报和记住你的事件，你写的事件文字和选的心情会发送给 Cloudflare Workers AI 和 Anthropic（经 Cloudflare AI Gateway）。日记和照片永远不会发送。',
    weather: '花园天气', weatherBody: '你那里下雨下雪，花园里也会下雨下雪。这一项不是 AI。只读取一次大致位置，只保留约 11 公里范围的粗略区域，发给挪威气象局（MET Norway）查天气。朋友只看到天气，看不到你在哪里。接下来手机会再问你一次定位。',
    note: '之后随时可以在「我 → AI 与隐私」里关闭。', noteBoth: '之后随时可以在「我」里分别关闭。', on: '开启 AI', both: '两个都开启', onlyAi: '只开启 AI', off: '先不开启', failed: '没有保存成功，请再试一次。' },
};
type Consent = { aiProcessing: boolean; createdAt?: string; updatedAt?: string };

function Choice({ title, main = false, low, disabled, onPress }: { title: string; main?: boolean; low: boolean; disabled: boolean; onPress: () => void }) {
  const { theme } = usePanelTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.choice, { borderColor: theme.gold }, main ? { backgroundColor: theme.gold } : null, low ? styles.each : null, disabled || pressed ? styles.dim : null]}>
    <Text style={[styles.choiceText, { color: main ? '#103431' : theme.text }]}>{title}</Text>
  </Pressable>;
}

// `onOpenChange` lets the Garden hold other celebrations (the Fairy Bond level-up) until this is answered.
export function AiConsentPrompt({ onOpenChange }: { onOpenChange?: (open: boolean) => void } = {}) {
  const owner = useAuth().session?.user.id;
  const copy = COPY[useAppLocale()];
  const { theme } = usePanelTheme();
  const [version, setVersion] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [sky, setSky] = useState(false), { height } = useWindowDimensions(), low = height < 520;
  useEffect(() => {
    if (!owner) return;
    let active = true;
    // Any failure: no prompt now, it asks again next time. AI simply stays off.
    Promise.all([apiRequest<Consent>(`/users/${owner}/ai-consent`), apiRequest<{ version: string }>('/ai/disclosure'), loadWeather().catch(() => null)]).then(([consent, disclosure, weather]) => {
      if (!active || !consent.createdAt || consent.createdAt !== consent.updatedAt || consent.aiProcessing) return;
      setSky(weather?.available === true && !weather.enabled); setVersion(disclosure.version);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [owner]);
  // It waits its turn behind the welcome gift and today's check-in, never over them.
  const held = useBondCelebrationHeld();
  const open = Boolean(version && owner && !held);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  if (!open) return null;
  const save = async (on: boolean, weather = false) => {
    setBusy(true); setError('');
    try {
      await apiRequest(`/users/${owner}/ai-consent`, 'PUT', { aiProcessing: on, personalization: on, memoryEnabled: on, disclosureVersion: version });
      // The phone's own question about location lies over this card; the position itself comes later. Said no, or no position: the
      // weather stays off, and Me → Garden weather is there for another time.
      if (weather) await new Promise<void>(resolve => { turnOnWeather(resolve).then(() => resolve(), () => resolve()); setTimeout(resolve, 15000); });
      setVersion(null);
    } catch { setError(copy.failed); } finally { setBusy(false); }
  };
  return <View testID="ai-consent-prompt" style={styles.layer}>
    <Pressable accessible={false} style={StyleSheet.absoluteFill} />
    <View accessibilityViewIsModal style={[styles.sheet, low ? styles.wide : null, { backgroundColor: theme.surface, borderColor: theme.gold }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>{sky ? copy.titleBoth : copy.title}</Text>
      <ScrollView style={{ maxHeight: Math.max(110, height - (low ? 190 : 340)) }} contentContainerStyle={low && sky ? styles.sides : styles.words}>
        <View style={[styles.words, low && sky ? styles.each : null]}>
          {sky ? <Text style={[styles.name, { color: theme.text }]}>{copy.ai}</Text> : null}
          <Text style={[styles.body, { color: theme.text }]}>{copy.body}</Text>
        </View>
        {sky ? <View testID="weather-consent" style={[low ? styles.beside : styles.second, { borderColor: theme.gold }]}>
          <Text style={[styles.name, { color: theme.text }]}>{copy.weather}</Text>
          <Text style={[styles.body, { color: theme.text }]}>{copy.weatherBody}</Text>
        </View> : null}
      </ScrollView>
      <Text style={[styles.note, { color: theme.muted }]}>{sky ? copy.noteBoth : copy.note}</Text>
      {error ? <Text accessibilityRole="alert" style={[styles.note, { color: theme.text }]}>{error}</Text> : null}
      <View style={low ? styles.row : styles.column}>
        <Choice low={low} main title={sky ? copy.both : copy.on} disabled={busy} onPress={() => void save(true, sky)} />
        {sky ? <Choice low={low} title={copy.onlyAi} disabled={busy} onPress={() => void save(true)} /> : null}
        <Choice low={low} title={copy.off} disabled={busy} onPress={() => void save(false)} />
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 70, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(8, 24, 22, 0.55)' },
  sheet: { width: '100%', maxWidth: 380, gap: 10, padding: 18, borderRadius: 18, borderWidth: 1 },
  title: { fontFamily: 'serif', fontSize: 19, fontWeight: '700' },
  wide: { maxWidth: 640, padding: 14 },
  column: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  each: { flex: 1 },
  choice: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 23, borderWidth: 1 },
  choiceText: { fontFamily: 'serif', fontSize: 16, lineHeight: 22, textAlign: 'center' },
  dim: { opacity: .6 },
  words: { gap: 6 },
  name: { fontFamily: 'serif', fontSize: 16, lineHeight: 22, fontWeight: '700' },
  // On a phone held sideways the two stand next to each other, so both can be read without scrolling.
  sides: { flexDirection: 'row', gap: 16 },
  beside: { flex: 1, gap: 6, paddingLeft: 16, borderLeftWidth: StyleSheet.hairlineWidth },
  second: { marginTop: 6, paddingTop: 10, gap: 6, borderTopWidth: StyleSheet.hairlineWidth },
  body: { fontSize: 14, lineHeight: 21 },
  note: { fontSize: 12, lineHeight: 18 },
});
