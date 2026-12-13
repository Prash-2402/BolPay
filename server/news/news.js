// Today's news: headlines from public feeds only, never scraped pages. NEWS_FEEDS replaces the list with feeds you have
// permission to use: "Name|https://feed.example/rss", several separated by commas. A feed address with a key stays on the server.
import { HttpError } from '../http/errors.js';

// Public feeds meant for reuse with credit. Several, because a government site is sometimes down.
const DEFAULT = ['Press Information Bureau|https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3', 'UN News|https://news.un.org/feed/subscribe/hi/news/all/rss.xml',
  'Global Voices|https://globalvoices.org/-/world/south-asia/india/feed/', 'Reserve Bank of India|https://www.rbi.org.in/pressreleases_rss.xml'].join(',');
const WEEK_MS = 7 * 86400000, FRESH_MS = 15 * 60000, ASK_AGAIN_MS = 60000, MAX_ITEMS = 20, FROM_ONE = 6, MAX_BYTES = 1024 * 1024;
let saved = null, asking = null, triedAt = 0;

const feeds = () => (process.env.NEWS_FEEDS?.trim() || DEFAULT).split(',').map(f => { const at = f.indexOf('|'); return { name: f.slice(0, at).trim(), url: f.slice(at + 1).trim() }; }).filter(f => f.name && /^https:\/\//.test(f.url));
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) => { try { return e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e.toLowerCase()] ?? all; } catch { return ''; } });
// Plain text only: no tags, hidden characters or line breaks from the feed reach the app.
const plain = s => decode(decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/<[^>]*>/g, ' ').replace(/\p{Cf}/gu, '').replace(/[\p{Cc}\s]+/gu, ' ').trim();
const part = (xml, tag) => plain(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i').exec(xml)?.[1] ?? '');
const site = host => host.split('.').slice(/\.(gov|nic|co|org|net)\.in$/.test(host) ? -3 : -2).join('.');

// A link must be https and on the feed's own site, so a feed cannot send anyone elsewhere.
function safeLink(link, feed) {
  try { const u = new URL(link.replace(/^http:/i, 'https:')); return u.protocol === 'https:' && !u.username && site(u.hostname) === site(new URL(feed).hostname) ? u.href : null; } catch { return null; }
}
export function readFeed(xml, feed) {
  return [...xml.matchAll(/<item[\s>]([\s\S]*?)<\/item>/gi)].map(([, item]) => {
    const said = part(item, 'pubDate'), at = new Date(/(?:[A-Z]{1,4}|[+-]\d{4})$/.test(said) ? said : said + ' +0530'); // no zone: an Indian site's own time
    return { title: part(item, 'title').slice(0, 300), url: safeLink(part(item, 'link'), feed.url), source: feed.name, publishedAt: Number.isNaN(at.getTime()) ? null : at.toISOString() };
  }).filter(n => n.title && n.url).slice(0, FROM_ONE);
}
async function load(feed) {
  const res = await fetch(feed.url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; news reader)', Accept: 'application/rss+xml, text/xml' } });
  const text = res.ok ? await res.text() : '';
  if (!text || text.length > MAX_BYTES) throw new Error('feed');
  return readFeed(text, feed);
}
async function refresh() {
  triedAt = Date.now();
  const items = (await Promise.allSettled(feeds().map(load))).flatMap(r => (r.status === 'fulfilled' ? r.value : []));
  if (items.length) {
    const seen = new Set();
    // Newest first; a feed without times lists its latest, so it goes on top in its own order.
    saved = { at: Date.now(), items: items.filter(n => !seen.has(n.url) && seen.add(n.url)).sort((a, b) => (b.publishedAt ?? '9').localeCompare(a.publishedAt ?? '9')).slice(0, MAX_ITEMS) };
  }
}
// old: the feed could not be read just now, so these are the last headlines that were.
export async function todaysNews() {
  if (!feeds().length) throw new HttpError(503, 'news_not_set');
  if ((!saved || Date.now() - saved.at > FRESH_MS) && (asking || Date.now() - triedAt > ASK_AGAIN_MS || !saved)) await (asking ??= refresh().finally(() => { asking = null; }));
  if (!saved) throw new HttpError(503, 'news_unavailable');
  // Only this week's news (HANDOVER 7.7). An item with no date is a feed's newest, so it stays.
  const since = Date.now() - WEEK_MS, items = saved.items.filter(n => !n.publishedAt || Date.parse(n.publishedAt) >= since);
  return { items, updatedAt: new Date(saved.at).toISOString(), old: Date.now() - saved.at > FRESH_MS };
}
