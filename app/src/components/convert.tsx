// Press and hold any words or amount: see it in English or another language, and hear it.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { create } from 'zustand';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { LANGS, useSession } from '../state/session';
import { speak, stopSpeaking } from '../voice/voice';
import { amountInWords, localDigits, plainDigits } from '../../../shared/regional.js';
import { SCREEN_LINES, screenText } from '../../../shared/screens.js';
import { BigButton, Body, NoHold, useL } from './ui';
import { colors, fonts, radius, space } from '../theme';

const useSheet = create<{ text: string }>(() => ({ text: '' }));
export const openConvert = (text: string) => { if (text.trim()) { stopSpeaking(); useSheet.setState({ text: text.trim() }); } };

const AMOUNT = /^₹?\s*([\d,]+(?:\.\d{1,2})?)$/;
// Our own lines are found in the translations, so they change at once and without the internet.
function ownLine(text: string, from: string, to: string): string | null {
  for (const english of Object.keys(SCREEN_LINES)) if (english === text || screenText(from, english) === text) return screenText(to, english);
  return null;
}
async function convert(text: string, sentence: string, from: string, to: string): Promise<string> {
  const amount = AMOUNT.exec(plainDigits(text));
  if (amount) {
    const value = Number(amount[1].replace(/,/g, '')), words = amountInWords(to, Math.round(value * 100));
    return localDigits(to, (text.includes('₹') ? '₹' : '') + amount[1]) + (words ? '\n' + words : '');
  }
  const own = ownLine(text, from, to);
  if (own) return own;
  const r = await api('/api/translate', { method: 'POST', body: JSON.stringify({ text, sentence, to }) });
  return String(r.text);
}

export function ConvertSheet() {
  const text = useSheet(s => s.text), lang = useSession(s => s.lang), L = useL(), inset = useSafeAreaInsets();
  const [word, setWord] = useState(''); const [to, setTo] = useState('en'); const [result, setResult] = useState<string | null>(null); const [failed, setFailed] = useState(false);
  useEffect(() => { if (text) { setWord(text); setTo(lang === 'en' ? 'hi' : 'en'); } }, [text]);
  useEffect(() => {
    if (!text || !word) return;
    let live = true;
    setResult(null); setFailed(false);
    convert(word, text, lang, to).then(r => { if (live) setResult(r); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [text, word, to]);
  const close = () => { stopSpeaking(); useSheet.setState({ text: '' }); };
  const words = text.split(/\s+/).filter(w => w !== '·');
  const chip = (label: string, on: boolean, press: () => void, key: string) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press} style={[s.chip, on && { backgroundColor: colors.maroon }]}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 18, lineHeight: 28, color: on ? colors.cream : colors.ink }}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible={Boolean(text)} transparent animationType="slide" onRequestClose={close}>
      <Pressable accessibilityRole="button" accessibilityLabel={L('Close')} style={{ flex: 1, backgroundColor: '#00000066' }} onPress={close} />
      <NoHold>
        <View style={[s.sheet, { paddingBottom: inset.bottom + space.m }]}>
          <ScrollView style={{ maxHeight: 150 }} contentContainerStyle={s.chips}>
            {words.length > 1 ? chip(L('All of it'), word === text, () => setWord(text), 'all') : null}
            {words.map((w, i) => chip(w, word === w && word !== text, () => setWord(w.replace(/[.,!?।:;]+$/u, '') || w), w + i))}
          </ScrollView>
          <View style={s.result}>{result === null && !failed ? <ActivityIndicator color={colors.maroon} /> : <Body style={{ fontSize: 26, lineHeight: 40 }}>{failed ? 'Could not change this right now. Please try again.' : result ?? ''}</Body>}</View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.chips, { flexWrap: 'nowrap' }]}>
            {[...LANGS].sort((a, b) => Number(b[0] === 'en') - Number(a[0] === 'en')).map(([code, name]) => chip(name, to === code, () => setTo(code), code))}
          </ScrollView>
          <BigButton icon="play" label="Listen" disabled={!result} onPress={() => { speak(result!.split('\n').pop()!, to).catch(() => {}); }} />
          <BigButton label="Close" kind="quiet" onPress={close} />
        </View>
      </NoHold>
    </Modal>
  );
}
const s = StyleSheet.create({
  sheet: { backgroundColor: colors.ivory, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: space.l, gap: space.m },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  chip: { minHeight: 56, minWidth: 56, justifyContent: 'center', alignItems: 'center', paddingHorizontal: space.m, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  result: { minHeight: 90, justifyContent: 'center', backgroundColor: colors.card, borderRadius: radius.card, padding: space.m }
});
