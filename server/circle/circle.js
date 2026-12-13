// Circles: family-vouched friends and senior-centre circles joined by QR. Rule 13: no money in circles.
import { randomBytes, randomInt } from 'node:crypto';
import { query, tx } from '../db/pool.js';
import { HttpError } from '../http/errors.js';
import { hashToken } from '../auth/tokens.js';
import { audit } from '../audit/audit.js';

const INVITE_MS = 14 * 86400000;

// Rule 13: no links, phone numbers, UPI IDs or money requests in circle text.
export function blockedText(text) {
  const s = String(text || '');
  return /https?:\/\/|www\.|\.(com|in|net|org|ly)\b/i.test(s) || /(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/.test(s) ||
    /[a-z0-9.\-_]{2,}@[a-z]{2,}/i.test(s) || /\b(upi|paytm|gpay|phonepe|bhim|pay me|send money|transfer|otp|pin)\b|पैसे भेज|ரூபாய் அனுப்ப|টাকা পাঠা/i.test(s);
}

async function member(c, circleId, userId) {
  return (await c.query('SELECT role FROM circle_members WHERE circle_id = $1 AND user_id = $2 AND left_at IS NULL', [circleId, userId])).rows[0];
}

export async function listCircles(userId) {
  const { rows } = await query(`SELECT c.id, c.name, c.kind, c.organisation, c.verified, m.role FROM circles c JOIN circle_members m ON m.circle_id = c.id
    WHERE m.user_id = $1 AND m.left_at IS NULL ORDER BY c.id`, [userId]);
  return rows.map(r => ({ ...r, id: String(r.id) }));
}

// Centre circles need an organiser approved by the BolPay team (ORGANISER_PHONES env until the admin page exists).
export async function createCircle(userId, { name, kind, organisation }) {
  if (!['friends', 'centre'].includes(kind)) throw new HttpError(400, 'bad_kind');
  const n = String(name || '').trim().slice(0, 60);
  if (!n) throw new HttpError(400, 'bad_name');
  if (blockedText(n)) throw new HttpError(400, 'bad_name', 'Links, numbers and money talk are not allowed in circles.');
  if (kind === 'centre') {
    const phone = (await query('SELECT phone FROM users WHERE id = $1', [userId])).rows[0].phone;
    if (!String(process.env.ORGANISER_PHONES || '').split(',').map(s => s.trim()).includes(phone)) throw new HttpError(403, 'not_organiser', 'Only approved organisers can create centre circles.');
  }
  return tx(async c => {
    const row = (await c.query('INSERT INTO circles (name, kind, owner_id, organisation, verified) VALUES ($1,$2,$3,$4,$5) RETURNING id', [n, kind, userId, organisation ? String(organisation).slice(0, 80) : null, kind === 'centre'])).rows[0];
    await c.query("INSERT INTO circle_members (circle_id, user_id, role) VALUES ($1,$2,'organiser')", [row.id, userId]);
    await audit(c, userId, 'circle.created', 'circle:' + row.id, { kind });
    return { id: String(row.id) };
  });
}

export async function createCircleInvite(userId, circleId) {
  return tx(async c => {
    const m = await member(c, circleId, userId);
    if (!m || m.role !== 'organiser') throw new HttpError(403, 'not_allowed');
    const token = randomBytes(18).toString('base64url');
    const code = String(randomInt(0, 100000000)).padStart(8, '0');
    const expires = new Date(Date.now() + INVITE_MS);
    await c.query('INSERT INTO circle_invites (circle_id, token_hash, expires_at) VALUES ($1,$2,$3), ($1,$4,$3)', [circleId, hashToken('t:' + token), expires, hashToken('c:' + code)]);
    return { qr_token: token, code, expires_at: expires };
  });
}

// Preview first (confirm=false), then join (confirm=true).
export async function joinCircle(userId, { token, code, confirm }) {
  const h = token ? hashToken('t:' + token) : hashToken('c:' + String(code || '').replace(/\D/g, ''));
  return tx(async c => {
    const inv = (await c.query('SELECT i.*, c.name, c.organisation, c.kind FROM circle_invites i JOIN circles c ON c.id = i.circle_id WHERE i.token_hash = $1 AND i.expires_at > now() AND i.uses < i.max_uses FOR UPDATE OF i', [h])).rows[0];
    if (!inv) throw new HttpError(404, 'invite_invalid', 'This code is not valid.');
    const preview = { circleId: String(inv.circle_id), name: inv.name, organisation: inv.organisation, kind: inv.kind };
    if (!confirm) return { preview };
    if (!(await member(c, inv.circle_id, userId))) {
      await c.query(`INSERT INTO circle_members (circle_id, user_id) VALUES ($1,$2) ON CONFLICT (circle_id, user_id) DO UPDATE SET left_at = NULL, joined_at = now()`, [inv.circle_id, userId]);
      await c.query('UPDATE circle_invites SET uses = uses + 1 WHERE id = $1', [inv.id]);
      await c.query("INSERT INTO consents (user_id, kind) VALUES ($1, 'circle')", [userId]);
    }
    return { joined: true, preview };
  });
}

export async function listPosts(userId, circleId, before) {
  if (!(await member({ query: (t, p) => query(t, p) }, circleId, userId))) throw new HttpError(404, 'not_found');
  const { rows } = await query(`SELECT p.id, p.kind, p.text, p.media_key, p.created_at, p.author_id, pr.name AS author,
      (SELECT json_object_agg(emoji, n) FROM (SELECT emoji, count(*) n FROM reactions WHERE post_id = p.id GROUP BY emoji) x) AS reactions
    FROM posts p JOIN profiles pr ON pr.user_id = p.author_id
    WHERE p.circle_id = $1 AND p.hidden_at IS NULL AND ($2::bigint IS NULL OR p.id < $2)
      AND NOT EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = $3 AND b.blocked_id = p.author_id)
    ORDER BY p.id DESC LIMIT 30`, [circleId, before || null, userId]);
  return rows.map(r => ({ ...r, id: String(r.id), author_id: String(r.author_id) }));
}

export async function addPost(userId, circleId, { kind, text, media_key }) {
  if (!['voice', 'photo', 'text', 'checkin', 'event'].includes(kind)) throw new HttpError(400, 'bad_kind');
  if (text && (String(text).length > 500 || blockedText(text))) throw new HttpError(400, 'not_allowed_text', 'Links, numbers and money talk are not allowed in circles.');
  if (['voice', 'photo'].includes(kind) && !media_key) throw new HttpError(400, 'media_needed');
  return tx(async c => {
    const m = await member(c, circleId, userId);
    if (!m) throw new HttpError(404, 'not_found');
    if (kind === 'event' && m.role !== 'organiser') throw new HttpError(403, 'not_allowed');
    if (media_key) {
      const owned = (await c.query('SELECT mime FROM media WHERE key = $1 AND owner_id = $2', [media_key, userId])).rows[0];
      if (!owned || !owned.mime.startsWith(kind === 'voice' ? 'audio/' : 'image/')) throw new HttpError(400, 'bad_media');
    }
    const p = (await c.query('INSERT INTO posts (circle_id, author_id, kind, text, media_key) VALUES ($1,$2,$3,$4,$5) RETURNING id', [circleId, userId, kind, text || null, media_key || null])).rows[0];
    return { id: String(p.id) };
  });
}

export async function react(userId, postId, emoji) {
  if (!['🙏', '❤️', '👍'].includes(emoji)) throw new HttpError(400, 'bad_emoji');
  const p = (await query('SELECT circle_id FROM posts WHERE id = $1', [postId])).rows[0];
  if (!p || !(await member({ query: (t, a) => query(t, a) }, p.circle_id, userId))) throw new HttpError(404, 'not_found');
  await query('INSERT INTO reactions (post_id, user_id, emoji) VALUES ($1,$2,$3) ON CONFLICT (post_id, user_id) DO UPDATE SET emoji = $3', [postId, userId, emoji]);
  return { ok: true };
}

export async function report(userId, postId, reason) {
  const p = (await query('SELECT circle_id FROM posts WHERE id = $1', [postId])).rows[0];
  if (!p || !(await member({ query: (t, a) => query(t, a) }, p.circle_id, userId))) throw new HttpError(404, 'not_found');
  await query('INSERT INTO reports (post_id, reporter_id, reason) VALUES ($1,$2,$3)', [postId, userId, String(reason || '').slice(0, 200)]);
  return { ok: true };
}

// Leaving takes one tap and a yes. An organiser hands over to whoever joined first, so the circle keeps one.
export async function leaveCircle(userId, circleId) {
  return tx(async c => {
    await c.query('SELECT id FROM circles WHERE id = $1 FOR UPDATE', [circleId]);
    const m = await member(c, circleId, userId);
    if (!m) throw new HttpError(404, 'not_found');
    await c.query("UPDATE circle_members SET left_at = now(), role = 'member' WHERE circle_id = $1 AND user_id = $2", [circleId, userId]);
    if (m.role === 'organiser') await c.query(`UPDATE circle_members SET role = 'organiser' WHERE circle_id = $1
      AND user_id = (SELECT user_id FROM circle_members WHERE circle_id = $1 AND left_at IS NULL ORDER BY joined_at, user_id LIMIT 1)
      AND NOT EXISTS (SELECT 1 FROM circle_members WHERE circle_id = $1 AND left_at IS NULL AND role = 'organiser')`, [circleId]);
    await audit(c, userId, 'circle.left', 'circle:' + circleId, {});
    return { ok: true };
  });
}

// Blocking hides that person's messages from this user only; nobody is told. Only someone from a shared circle.
export async function block(userId, otherId) {
  const shared = (await query(`SELECT 1 FROM circle_members a JOIN circle_members b ON b.circle_id = a.circle_id
    WHERE a.user_id = $1 AND b.user_id::text = $2 AND a.user_id <> b.user_id LIMIT 1`, [userId, String(otherId)])).rows.length;
  if (!shared) throw new HttpError(404, 'not_found');
  await query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, otherId]);
  return { ok: true };
}
export async function unblock(userId, otherId) {
  await query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id::text = $2', [userId, String(otherId)]);
  return { ok: true };
}
export async function listBlocked(userId) {
  const { rows } = await query('SELECT b.blocked_id, p.name FROM blocks b JOIN profiles p ON p.user_id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY p.name', [userId]);
  return rows.map(r => ({ id: String(r.blocked_id), name: r.name }));
}

// Daily "I'm fine today" check-in, posted to each of the user's circles once a day.
export async function checkin(userId) {
  const circles = await listCircles(userId);
  for (const c of circles) {
    await query(`INSERT INTO posts (circle_id, author_id, kind, text) SELECT $1, $2, 'checkin', NULL
      WHERE NOT EXISTS (SELECT 1 FROM posts WHERE circle_id = $1 AND author_id = $2 AND kind = 'checkin' AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = (now() AT TIME ZONE 'Asia/Kolkata')::date)`, [c.id, userId]);
  }
  return { ok: true, circles: circles.length };
}
