// One question at a time, by voice or by tapping; then everything is shown for checking, and only "Check now" looks for
// schemes. Nothing leaves the phone and nothing is kept: closing the screen forgets the answers.
import { useEffect, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Choice, Field, Notice, Row, Screen, Section, digits, useL } from '../../components/ui';
import { useByVoice } from '../../voice/navigate';
import { usePension } from '../../state/pension';
import { useSession } from '../../state/session';
import { detectYesNo, parseAmount, tokens } from '../../../../shared/nlu.js';
import { STATES, SCHEMES, findSchemes, incomeBand, questionsFor, spokenIncome, validAge } from '../../../../shared/pensions.js';

type Answers = Record<string, any>;
const RESULT: Record<string, [string, 'check' | 'question' | 'close']> = { likely: ['Likely eligible', 'check'], maybe: ['May be eligible. More details needed.', 'question'], no: ['Does not match your answers', 'close'] };

export default function Find() {
  const { voice } = useLocalSearchParams<{ voice?: string }>();
  const L = useL(), lang = useSession(s => s.lang);
  const [answers, setAnswers] = useState<Answers>({}); const [at, setAt] = useState(0); const [phase, setPhase] = useState<'ask' | 'review' | 'results'>('ask');
  const [age, setAge] = useState(''); const [filter, setFilter] = useState('');
  const heard = useRef<any>(undefined), now = useRef({ answers, at, phase }); now.current = { answers, at, phase };
  useEffect(() => { if (voice) { useByVoice.setState({ on: true }); router.setParams({ voice: undefined }); } }, []);

  // Only while this screen is open, so a scheme can show why it fits.
  useEffect(() => { usePension.setState({ answers: phase === 'results' ? answers : null }); }, [phase, answers]);
  useEffect(() => () => usePension.setState({ answers: null }), []);

  const list = questionsFor(answers), q = list[at];
  const shown = (key: string, value: any) => { const question = questionsFor({}).find((x: any) => x.key === key); return value == null ? L('Not answered') : key === 'age' ? digits(value) : key === 'state' ? L(value) : L((question?.options?.find((o: any) => o[0] === value) ?? [0, ''])[1] as string); };
  const put = (value: any) => {
    const next = { ...now.current.answers, [questionsFor(now.current.answers)[now.current.at].key]: value }, more = questionsFor(next);
    setAnswers(next); setAge(''); setFilter('');
    heard.current = undefined;
    // On to the first question still open, so changing one answer comes straight back to the review.
    const open = more.findIndex((x: any) => !(x.key in next)), last = open < 0;
    now.current = { answers: next, at: last ? 0 : open, phase: last ? 'review' : 'ask' };
    if (last) setPhase('review'); else setAt(now.current.at);
    return last ? null : more[now.current.at];
  };
  // What was said, as an answer to this question; undefined when it is not clear.
  const understand = (texts: string[], say: string, question: any) => {
    const yes = detectYesNo(texts[0], say), n = parseAmount(texts[0]);
    if (question.kind === 'age') return n && validAge(n) ? n : undefined;
    if (question.kind === 'state') return STATES.find(s => texts.some(t => { const words = tokens(t); return [s, L(s)].some(name => tokens(name).every((w: string) => words.some((x: string) => x.startsWith(w)))); }));
    if (question.kind === 'income') { const income = spokenIncome(texts[0]); return income ? incomeBand(income) : undefined; }
    if (question.kind === 'disability') return yes === 'no' ? 'none' : n && n <= 100 ? (n >= 80 ? 'severe' : 'some') : undefined;
    return yes ?? undefined;
  };
  const askLine = (question: any) => L(question.ask) + (question.kind === 'income' ? ' ' + L('Say about how many rupees.') : question.kind === 'disability' ? ' ' + L('Say no, or the percent on the certificate.') : '');
  // Every spoken answer is read back and needs a yes before it counts.
  const hear = (texts: string[], say: string) => {
    if (now.current.phase !== 'ask') { if (now.current.phase === 'review' && detectYesNo(texts[0], say) === 'yes') { setPhase('results'); return true; } return false; }
    const question = questionsFor(now.current.answers)[now.current.at];
    if (heard.current !== undefined) {
      const ok = detectYesNo(texts[0], say), value = heard.current;
      heard.current = undefined;
      if (ok === 'yes') { const next = put(value); return next ? askLine(next) : L('Please check your answers on the screen. Shall I look for schemes?'); }
      if (ok === 'no') return L('Okay. Say it again.') + ' ' + askLine(question);
    }
    const value = understand(texts, say, question);
    if (value === undefined) return L('I did not understand that answer.') + ' ' + askLine(question);
    heard.current = value;
    return L('You said: {answer}. Is that right?', { answer: shown(question.key, value) });
  };

  if (phase === 'results') {
    const found = findSchemes(answers), fit = found.filter(f => f.result !== 'no'), rest = found.filter(f => f.result === 'no');
    return (
      <Screen back title="Schemes for you" say={fit.length ? fit.map(f => L(f.scheme.name) + '. ' + L(RESULT[f.result][0])).join(' ') : L('No scheme here matches your answers.')}
        footer={<><BigButton label="Change my answers" kind="secondary" onPress={() => setPhase('review')} /><BigButton label="Clear my details" kind="quiet" onPress={() => { setAnswers({}); setAt(0); setPhase('ask'); }} /></>}>
        <Notice icon="alert">This is only a first check. The government office decides who gets a pension.</Notice>
        {fit.map(f => <Row key={f.scheme.id} icon={RESULT[f.result][1]} title={f.scheme.name} detail={L(RESULT[f.result][0])} onPress={() => router.push({ pathname: '/pension/[id]', params: { id: f.scheme.id } })} />)}
        {fit.length ? null : <Body>No scheme here matches your answers.</Body>}
        {SCHEMES.some(s => s.state === answers.state) ? null : <Body muted>We do not have your state’s own pensions yet. Your state may have more.</Body>}
        <Row icon="next" title="See all government schemes" detail="Opens the myScheme website" onPress={() => router.push({ pathname: '/pension/[id]', params: { id: 'myscheme' } })} />
        {rest.length ? <Section>Does not match your answers</Section> : null}
        {rest.map(f => <Row key={f.scheme.id} title={f.scheme.name} detail={f.rules.filter((r: any) => r.ok === false).map((r: any) => L('Needs: {rule}', { rule: L(r.label) })).join('. ')} onPress={() => router.push({ pathname: '/pension/[id]', params: { id: f.scheme.id } })} />)}
      </Screen>
    );
  }
  if (phase === 'review') return (
    <Screen back title="Check your answers" say={L('Please check your answers on the screen. Shall I look for schemes?')} hear={hear} footer={<BigButton label="Check now" onPress={() => setPhase('results')} />}>
      <Body muted>Tap an answer to change it.</Body>
      {list.map((x: any, i: number) => <Row key={x.key} title={x.ask} detail={shown(x.key, answers[x.key])} onPress={() => { heard.current = undefined; setAt(i); setPhase('ask'); }} />)}
    </Screen>
  );
  return (
    <Screen back title={q.ask} lead={L('{n} of {total}', { n: digits(at + 1), total: digits(list.length) })} say={askLine(q)} hear={hear}
      footer={<>
        {q.kind === 'age' ? <BigButton label="Continue" disabled={!validAge(Number(age))} onPress={() => put(Number(age))} /> : null}
        <BigButton label="Skip this question" kind="quiet" onPress={() => put(null)} />
      </>}>
      {q.kind === 'age' ? <Field value={age} onChangeText={v => setAge(v.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel="Age in years" placeholder="65" autoFocus /> : null}
      {q.kind === 'state' ? <><Field value={filter} onChangeText={setFilter} accessibilityLabel="Find your state" placeholder="Find your state" />
        <Choice options={STATES.filter(s => !filter || [s, L(s)].some(n => n.toLowerCase().includes(filter.toLowerCase()))).map(s => [s, s] as const)} value={answers.state} onChange={put} /></> : null}
      {q.options ? <Choice options={q.options as any} value={answers[q.key]} onChange={put} /> : null}
    </Screen>
  );
}
