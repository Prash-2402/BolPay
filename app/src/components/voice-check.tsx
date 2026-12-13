// Shown only when this phone has no voice for the chosen language, with the way to the phone's own voice settings.
import { useEffect, useState } from 'react';
import { AppState, Linking } from 'react-native';
import { BigButton, Notice, useT } from './ui';
import { forgetVoices, phoneHasVoice } from '../voice/voice';
import { ON_WEB } from './wide';
import { useSession } from '../state/session';

export function VoiceCheck() {
  const lang = useSession(s => s.lang), t = useT();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    const look = () => phoneHasVoice(lang).then(has => { if (live) setMissing(!has); });
    look();
    const sub = AppState.addEventListener('change', s => { if (s === 'active') { forgetVoices(); look(); } }); // back from the settings
    return () => { live = false; sub.remove(); };
  }, [lang]);
  if (!missing) return null;
  return <>
    <Notice>{t('noVoice')}</Notice>
    {ON_WEB ? null : <BigButton label="Add this voice to the phone" kind="secondary" onPress={() => Linking.sendIntent('com.android.settings.TTS_SETTINGS').catch(() => Linking.openSettings())} />}
  </>;
}
