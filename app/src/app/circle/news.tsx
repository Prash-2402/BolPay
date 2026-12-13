// Today's news: real headlines from official feeds (server/news/news.js). Nothing plays by itself, and each headline opens
// the publisher's own page. A headline is read aloud in the language it was written in; press and hold translates it.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { BigButton, Body, Card, Notice, Screen, shortTime, useL } from '../../components/ui';
import { api, ApiError } from '../../api/client';
import { keepNews, lastNews } from '../../state/news';
import { useSession } from '../../state/session';
import { speak, stopSpeaking } from '../../voice/voice';
import { colors } from '../../theme';
import { detectScript, looksMarathi } from '../../../../shared/nlu.js';

type News = { items: { title: string; url: string; source: string; publishedAt: string | null }[]; updatedAt: string; old?: boolean };
const languageOf = (text: string) => { const s = detectScript(text); return s === 'hi' && looksMarathi(text) ? 'mr' : s ?? 'en'; };

export default function TodaysNews() {
  const L = useL(), lang = useSession(s => s.lang);
  const [news, setNews] = useState<News | null>(null); const [busy, setBusy] = useState(true); const [message, setMessage] = useState('');
  const [reading, setReading] = useState<number | null>(null), run = useRef(0);
  const stop = useCallback(() => { run.current++; stopSpeaking(); setReading(null); }, []);
  const load = useCallback(async () => {
    setBusy(true); setMessage('');
    try { const n = await api<News>('/api/news'); setNews(n); keepNews(n); if (n.old) setMessage('New headlines could not be loaded. These are older ones.'); }
    catch (e) {
      const before = await lastNews();
      if (before) setNews({ ...before, old: true });
      setMessage(before ? 'New headlines could not be loaded. These are older ones.' : e instanceof ApiError && e.code === 'news_not_set' ? 'News is not set up yet.' : 'The news could not be loaded. Please try again.');
    } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); return stop; }, [load, stop]);
  // One headline, or all of them from the top. A new tap ends the reading before it.
  const read = async (from: number, all: boolean) => {
    const my = ++run.current;
    for (let i = from; news && i < (all ? news.items.length : from + 1); i++) {
      setReading(i);
      if (!(await speak(news.items[i].title, languageOf(news.items[i].title)).catch(() => false)) || run.current !== my) break;
    }
    if (run.current === my) setReading(null);
  };
  const open = (url: string) => { stop(); if (/^https:\/\//.test(url)) Linking.openURL(url).catch(() => setMessage('Could not open the website. Please try again.')); };
  return (
    <Screen back mute title="Today's news" footer={<BigButton label="Refresh" kind="secondary" busy={busy} onPress={() => { stop(); load(); }} />}>
      <Notice>{message}</Notice>
      {news ? <Body muted>{L('Last updated: {time}', { time: shortTime(lang, news.updatedAt) })}</Body> : busy ? <ActivityIndicator size="large" color={colors.maroon} /> : null}
      {news && !news.items.length ? <Body muted>No headlines right now.</Body> : null}
      {news?.items.length ? <BigButton icon={reading === null ? 'play' : 'stop'} label={reading === null ? 'Read the headlines aloud' : 'Stop reading'} onPress={() => (reading === null ? read(0, true) : stop())} /> : null}
      {news?.items.map((n, i) => (
        <Card key={n.url}>
          <Body>{n.title}</Body>
          <Body muted>{n.source + (n.publishedAt ? ' · ' + shortTime(lang, n.publishedAt) : '')}</Body>
          <View style={{ gap: 8 }}>
            <BigButton label="Open the full story" kind="secondary" onPress={() => open(n.url)} />
            <BigButton icon={reading === i ? 'stop' : 'play'} label={reading === i ? 'Stop reading' : 'Read aloud'} kind="quiet" onPress={() => (reading === i ? stop() : read(i, false))} />
          </View>
        </Card>
      ))}
      {news?.items.length ? <Body muted>Headlines are read in the language they were written in. Press and hold one to translate it.</Body> : null}
    </Screen>
  );
}
