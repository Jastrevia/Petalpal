import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SECONDARY_EMOTION_LABELS } from '../../lib/flower-variant-config.js';
import { EMOTIONS_ZH, emotionNameText } from '../src/services/emotionNames.ts';

test('every emotion AI can read has a Chinese word, and Events shows it', () => {
  for (const label of SECONDARY_EMOTION_LABELS) {
    assert.match(EMOTIONS_ZH[label] ?? '', /^[一-鿿]+$/, label);
    assert.equal(emotionNameText(label, 'zh-Hans'), EMOTIONS_ZH[label]);
    assert.equal(emotionNameText(label, 'en'), label);
  }
  assert.equal(emotionNameText('fear', 'zh-Hans'), '害怕');
  assert.equal(emotionNameText('constructor', 'zh-Hans'), 'constructor');
  const panel = readFileSync(new URL('../src/components/features/EventsPanel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /style=\{styles\.chip\}>\{emotionNameText\(item, locale\)\}/);
});
