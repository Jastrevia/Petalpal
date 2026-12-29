import { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { requestEventReply, type EventReply } from '../../services/eventReply';
import { useAppLocale } from '../../services/locale';
import { useFairyName, withFairyName } from '../../services/fairyName';
import { AiOutputReport } from '../features/AiPrivacySettings';
import { usePanelTheme } from '../features/PanelTheme';
import { SafetySupportInline } from '../features/SafetySupport';
import { PetalRain } from './PetalRain';
import { SitWithHer } from './SitWithHer';
import { TeaTogether } from './TeaTogether';

const COPY = {
  en: { name: '{fairy}', reading: '{fairy} is reading what you wrote…', sit: 'Sit with me for a while', tea: 'Make tea together', cheer: 'Have a cup to celebrate', write: 'I want to say more', ai: 'Written by AI from this Event', report: 'Report this reply' },
  'zh-Hans': { name: '小花仙 {fairy}', reading: '小花仙 {fairy} 正在读你写的…', sit: '陪我坐一会儿', tea: '一起泡杯茶', cheer: '泡杯茶庆祝一下', write: '我还想说说', ai: '由 AI 根据这件事写的', report: '举报这条回应' },
};

// Her reply under a saved Event. Big good news gets a gold edge, a short fall of petals and a cup to celebrate; a heavy moment
// also gets three things to do beside her; words of danger get the help page instead of a reply. No answer from the server: no card.
export function EventReplyCard({ eventId, choices, onWrite, onLayout }: {
  eventId: string; choices: boolean; onWrite: () => void; onLayout?: (event: LayoutChangeEvent) => void;
}) {
  const copy = withFairyName(COPY[useAppLocale()], useFairyName());
  const { theme } = usePanelTheme();
  const [reply, setReply] = useState<EventReply | null | undefined>(undefined);
  const [open, setOpen] = useState<'sit' | 'tea' | null>(null);
  const [shown] = useState(() => new Animated.Value(0));
  const asked = useRef<string | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (asked.current === eventId) return;
    asked.current = eventId;
    void requestEventReply(eventId).then(answer => {
      if (!mounted.current) return;
      setReply(answer);
      Animated.timing(shown, { toValue: 1, duration: 350, useNativeDriver: true }).start();
    });
  }, [eventId, shown]);
  if (reply === null) return null;
  if (reply?.concern) return <View onLayout={onLayout}><SafetySupportInline concern={reply.concern} /></View>;
  const choice = (title: string, onPress: () => void) => <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.choice, { borderColor: theme.gold, backgroundColor: theme.input }, pressed && styles.pressed]}>
    <Text style={[styles.choiceText, { color: theme.text }]}>{title}</Text></Pressable>;
  return <View testID="event-reply" onLayout={onLayout} style={[styles.card, { borderColor: theme.gold, backgroundColor: theme.surface }, reply?.joy && styles.joy]}>
    <View style={styles.row}>
      <Image accessible={false} source={require('../../../assets/bond/ppl-portrait.webp')} style={[styles.portrait, { borderColor: theme.gold }]} />
      <View style={styles.words}>
        <Text style={[styles.name, { color: theme.muted }]}>{copy.name}</Text>
        {!reply ? <Text accessibilityLiveRegion="polite" style={[styles.reading, { color: theme.muted }]}>{copy.reading}</Text>
          : <Animated.View style={{ opacity: shown }}><Text accessibilityLiveRegion="polite" selectable style={[styles.text, { color: theme.text }]}>{reply.text}</Text></Animated.View>}
      </View>
    </View>
    {reply?.low && choices ? <View style={styles.choices}>
      {choice(copy.sit, () => setOpen('sit'))}{choice(copy.tea, () => setOpen('tea'))}{choice(copy.write, onWrite)}
    </View> : null}
    {reply?.joy && !reply.low && choices ? <View style={styles.choices}>{choice(copy.cheer, () => setOpen('tea'))}</View> : null}
    {reply?.source === 'AI' ? <View style={styles.source}>
      <Text style={[styles.note, { color: theme.muted }]}>{copy.ai}</Text>
      <AiOutputReport kind="reply" outputId={reply.eventId} title={copy.report} linkStyle={{ ...styles.note, color: theme.muted, textDecorationLine: 'underline' }} />
    </View> : null}
    {reply?.joy ? <PetalRain /> : null}
    {open === 'sit' ? <SitWithHer onClose={() => setOpen(null)} /> : null}
    {open === 'tea' ? <TeaTogether onClose={() => setOpen(null)} /> : null}
  </View>;
}
const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 14 },
  joy: { borderWidth: 2, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  portrait: { width: 60, height: 60, borderRadius: 30, borderWidth: 1, backgroundColor: '#F2ECDD' },
  words: { flex: 1, gap: 4 },
  name: { fontSize: 13, lineHeight: 18 },
  reading: { fontFamily: 'serif', fontStyle: 'italic', fontSize: 16, lineHeight: 25 },
  text: { fontFamily: 'serif', fontSize: 17, lineHeight: 27 },
  choices: { gap: 8 },
  choice: { minHeight: 46, borderRadius: 23, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  choiceText: { fontFamily: 'serif', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  source: { gap: 0 },
  note: { fontSize: 12, lineHeight: 18 },
  pressed: { opacity: .8 },
});
