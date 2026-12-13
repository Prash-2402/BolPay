// One question a day, read aloud and answered by voice or by tapping; then as many more as the person likes.
import { useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { BigButton, Body, Notice, Screen, Title, useL, useType } from '../../components/ui';
import { useSession } from '../../state/session';
import { speak, stopSpeaking } from '../../voice/voice';
import { QUIZ, quizOfDay } from '../../../../shared/quiz.js';
import { tokens } from '../../../../shared/nlu.js';

const DAY = 86400000;
export default function Quiz() {
  const lang = useSession(s => s.lang), L = useL(), ty = useType();
  const [more, setMore] = useState(0); const [picked, setPicked] = useState<string | null>(null);
  // Further questions are the ones from coming days, so nothing repeats until all have been seen.
  const quiz = useMemo(() => quizOfDay(lang, Date.now() + more * DAY), [lang, more]);
  const read = async (lines: string[]) => { for (const line of lines) if (!(await speak(line, lang).catch(() => false))) return; };
  const ask = () => { read([quiz.question, ...quiz.options]); };
  useEffect(() => { ask(); return () => stopSpeaking(); }, [quiz]);
  const result = (option: string) => option === quiz.answer ? [L('Yes, that is right.')] : [L('The right answer is this one.'), quiz.answer];
  const pick = (option: string) => { setPicked(option); read(result(option)); };
  const next = () => { setPicked(null); setMore(n => (n + 1) % QUIZ.length); };
  const hear = (texts: string[]) => {
    if (picked !== null) return false;
    const said = texts.map(t => tokens(t)), found = quiz.options.find((o: string) => said.some(w => tokens(o).some((x: string) => w.includes(x))));
    if (!found) return false;
    setPicked(found);
    return result(found).join(' ');
  };
  return (
    <Screen back title={more ? 'Another question' : "Today's question"} say={picked === null ? quiz.question : undefined} hear={hear} footer={picked === null ? <BigButton icon="play" label="Hear it again" kind="quiet" onPress={ask} /> : <>
      <BigButton label="Another question" onPress={next} />
      <BigButton icon="plus" label="Add my own question" kind="secondary" onPress={() => router.push('/circle/ask')} />
    </>}>
      <Body style={{ fontSize: ty.lead, lineHeight: ty.lead * 1.45 }}>{quiz.question}</Body>
      {picked === null ? quiz.options.map((o: string) => <BigButton key={o} label={o} kind="secondary" onPress={() => pick(o)} />) : <>
        <Notice icon={picked === quiz.answer ? 'check' : 'bell'}>{picked === quiz.answer ? 'Yes, that is right.' : 'The right answer is this one.'}</Notice>
        <Title>{quiz.answer}</Title>
      </>}
    </Screen>
  );
}
