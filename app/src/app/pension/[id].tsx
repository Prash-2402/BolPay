// One scheme: what it gives, why it may fit, where the rules come from, and the government page, opened only after a yes.
import { useState } from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BigButton, Body, Card, Notice, Row, Screen, Section, shortDate, useL } from '../../components/ui';
import { usePension } from '../../state/pension';
import { useSession } from '../../state/session';
import { MYSCHEME, REVIEWED, SCHEMES, checkScheme, officialHost } from '../../../../shared/pensions.js';

export default function Scheme() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const given = usePension(s => s.answers);
  const L = useL(), lang = useSession(s => s.lang);
  const [leaving, setLeaving] = useState(id === 'myscheme' ? MYSCHEME : ''); const [error, setError] = useState('');
  const scheme = SCHEMES.find(s => s.id === id);
  const check = scheme && given ? checkScheme(scheme, given) : null;
  const host = officialHost(leaving);
  const go = () => { if (host) Linking.openURL(leaving).then(() => setLeaving(''), () => setError('Could not open the website. Please try again.')); };
  return (
    <Screen back title={scheme?.name ?? 'All government schemes'} say={scheme ? [scheme.name, scheme.gives, scheme.where].map(x => L(x)).join('. ') : undefined}
      footer={leaving ? undefined : <BigButton label="Open the government website" onPress={() => setLeaving(scheme!.apply)} />}>
      {leaving ? <Card>
        <Body>{host ? L('This opens {site}, a government website, outside BolPay.', { site: host }) : L('This link is not a government website, so BolPay will not open it.')}</Body>
        <Body muted>Never share an OTP or PIN with anyone who offers to fill the form for you.</Body>
        {host ? <BigButton label="Yes, open it" onPress={go} /> : null}
        {scheme ? <BigButton label="Back" kind="secondary" onPress={() => setLeaving('')} /> : null}
      </Card> : null}
      <Notice>{error}</Notice>
      {scheme ? <>
        <Body>{scheme.gives}</Body>
        <Section>Who it is for</Section>
        {scheme.rules.map(([label], i) => { const ok = check?.rules[i].ok; return <Row key={label as string} icon={!check ? 'check' : ok ? 'check' : ok === false ? 'close' : 'question'} title={label as string} detail={!check || ok ? undefined : ok === false ? 'Does not match your answers' : 'Not known yet'} />; })}
        {scheme.also.length ? <Section>The office will also check</Section> : null}
        {scheme.also.map(a => <Body key={a}>{a}</Body>)}
        <Section>How to apply</Section>
        <Body>{scheme.where}</Body>
        <Notice icon="alert">This is only a first check. The government office decides who gets a pension.</Notice>
        <Row icon="receipt" title="Where these rules come from" detail={(officialHost(scheme.source) ?? '') + ' · ' + shortDate(lang, REVIEWED)} onPress={() => setLeaving(scheme.source)} />
      </> : null}
    </Screen>
  );
}
