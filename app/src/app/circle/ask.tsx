// A question for friends: typed, or said one line at a time. The server mixes the answers and keeps the right one hidden.
import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Field, Notice, Row, Screen, Section, useL } from '../../components/ui';
import { useAction } from '../../components/use-action';
import { api } from '../../api/client';

const STEPS = ['Say the question.', 'Say the right answer.', 'Say one wrong answer.', 'Say another wrong answer, or say done.'];

export default function Ask() {
  const given = useLocalSearchParams<{ circleId?: string }>().circleId;
  const L = useL();
  const [lines, setLines] = useState(['', '', '', '']); const [circles, setCircles] = useState<any[]>([]); const [circleId, setCircleId] = useState(given ?? '');
  const at = useRef(0);
  const { busy, message, run } = useAction();
  useEffect(() => { if (!given) api('/api/circles').then(r => { setCircles(r.circles); if (r.circles.length === 1) setCircleId(r.circles[0].id); }).catch(() => {}); }, []);
  const put = (i: number, v: string) => setLines(old => old.map((x, j) => (j === i ? v : x)));
  const share = () => run(async () => {
    await api('/api/circles/' + circleId + '/questions', { method: 'POST', body: JSON.stringify({ question: lines[0], answers: lines.slice(1).filter(x => x.trim()) }) });
    router.back();
  });
  const hear = (texts: string[]) => { if (at.current > 3 || (at.current === 3 && texts[0].split(/\s+/).length === 1 && lines[2])) return true; put(at.current++, texts[0]); return at.current > 3 ? true : L(STEPS[at.current]); };
  return (
    <Screen back title="Add my own question" say={L(STEPS[0])} hear={hear} footer={<BigButton label="Share with the circle" busy={busy} disabled={!circleId || !lines[0].trim() || !lines[1].trim() || !lines[2].trim()} onPress={share} />}>
      <Field label="Question" value={lines[0]} onChangeText={v => put(0, v)} maxLength={200} multiline />
      <Field label="Right answer" value={lines[1]} onChangeText={v => put(1, v)} maxLength={60} />
      <Field label="Wrong answer" value={lines[2]} onChangeText={v => put(2, v)} maxLength={60} />
      <Field label="Another wrong answer (if you like)" value={lines[3]} onChangeText={v => put(3, v)} maxLength={60} />
      {given ? null : <><Section>Which circle?</Section>{circles.length ? circles.map(c => <Row key={c.id} icon={circleId === c.id ? 'check' : 'circle'} title={c.name} onPress={() => setCircleId(c.id)} />) : <Body muted>Start or join a circle first.</Body>}</>}
      <Notice>{message}</Notice>
    </Screen>
  );
}
