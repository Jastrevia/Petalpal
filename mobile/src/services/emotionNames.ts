// The secondary emotions AI reads in an Event come from the server in English
// (lib/flower-variant-config.js SECONDARY_EMOTION_LABELS). Every screen shows them through this table,
// so a zh-Hans owner never sees an English one. Unknown words stay as they are.
export const EMOTIONS_ZH: Readonly<Record<string, string>> = {
  admiration: '欣赏', amusement: '开怀', anger: '生气', annoyance: '烦躁', approval: '认可', caring: '关爱', confusion: '困惑',
  curiosity: '好奇', disappointment: '失望', disapproval: '不认同', disgust: '反感', excitement: '兴奋', fear: '害怕',
  gratitude: '感激', joy: '快乐', love: '爱', neutral: '平常', optimism: '乐观', remorse: '懊悔', sadness: '难过', surprise: '惊讶',
};
export const emotionNameText = (label: string, locale?: string | null) =>
  locale === 'zh-Hans' && Object.hasOwn(EMOTIONS_ZH, label) ? EMOTIONS_ZH[label] : label;
