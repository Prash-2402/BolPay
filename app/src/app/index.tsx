// Boot screen: the drawn couple and the BolPay name while the saved session is checked, then the next step.
import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useSession } from '../state/session';
import { firstStep } from '../state/onboarding';
import { Boot } from '../components/boot';

const SHOW_FOR = 1400; // long enough to see the picture, short enough not to keep anyone waiting

export default function Index() {
  const { ready, me } = useSession();
  const [shown, setShown] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => { const t = setTimeout(() => setShown(true), SHOW_FOR); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (!ready || me) return;
    // The intro and terms are in English; the language screen comes right after them.
    firstStep().then(step => { if (step !== '/language') useSession.setState({ lang: 'en' }); setNext(step); });
  }, [ready, me]);

  if (ready && shown && me) return <Redirect href={me.profile.name ? '/home' : '/name'} />;
  if (ready && shown && next) return <Redirect href={next as any} />;
  return <Boot />;
}
