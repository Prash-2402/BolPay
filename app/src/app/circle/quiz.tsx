// Today's question: read aloud, answered by tapping. Nothing is scored or stored.
import { useEffect, useMemo, useState } from 'react';
import { BigButton, Body, Notice, Screen, Title, useL, useType } from '../../components/ui';
import { useSession } from '../../state/session';
import { speak, stopSpeaking } from '../../voice/voice';
import { quizOfDay } from '../../../../shared/quiz.js';

export default function Quiz() {
  const lang = useSession(s => s.lang), L = useL(), ty = useType();
  const quiz = useMemo(() => quizOfDay(lang), [lang]);
  const [picked, setPicked] = useState<string | null>(null);
  // One line after another, until something else speaks or the screen closes.
  const read = async (lines: string[]) => { for (const line of lines) if (!(await speak(line, lang).catch(() => false))) return; };
  const ask = () => { read([quiz.question, ...quiz.options]); };
  useEffect(() => { ask(); return stopSpeaking; }, [quiz]);
  const pick = (option: string) => { setPicked(option); read(option === quiz.answer ? [L('Yes, that is right.')] : [L('The right answer is this one.'), quiz.answer]); };
  return (
    <Screen back title="Today's question" footer={<BigButton icon="play" label="Hear it again" kind="quiet" onPress={ask} />}>
      <Body style={{ fontSize: ty.lead, lineHeight: ty.lead * 1.45 }}>{quiz.question}</Body>
      {picked === null ? quiz.options.map(o => <BigButton key={o} label={o} kind="secondary" onPress={() => pick(o)} />) : <>
        <Notice icon={picked === quiz.answer ? 'check' : 'bell'}>{picked === quiz.answer ? 'Yes, that is right.' : 'The right answer is this one.'}</Notice>
        <Title>{quiz.answer}</Title>
        <Body muted>There is a new question tomorrow. You can ask your friends this one.</Body>
      </>}
    </Screen>
  );
}
