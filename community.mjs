import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.KIBAR_DATA || fileURLToPath(new URL('./private/', import.meta.url));
mkdirSync(root, { recursive: true, mode: 0o700 });
function credential(role) {
  if (process.env['KIBAR_' + role]) return process.env['KIBAR_' + role];
  const path = join(root, role + '.key');
  if (!existsSync(path))
    writeFileSync(path, randomBytes(24).toString('hex'), { mode: 0o600, flag: 'wx' });
  return readFileSync(path, 'utf8').trim();
}
const keys = { admin: credential('ADMIN'), care: credential('CARE') };
const db = new DatabaseSync(join(root, 'community.sqlite'));
db.exec(`
CREATE TABLE IF NOT EXISTS events(day TEXT PRIMARY KEY, state TEXT, note TEXT);
INSERT OR IGNORE INTO events VALUES ('2026-12-18','closed','');
CREATE TABLE IF NOT EXISTS tickets(day TEXT, token TEXT, code TEXT UNIQUE, name TEXT, guests INTEGER, present INTEGER DEFAULT 0, member INTEGER DEFAULT 0, welcome INTEGER, PRIMARY KEY(day,token));
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, kind TEXT, subject TEXT, contact TEXT, status TEXT DEFAULT 'new', created TEXT DEFAULT CURRENT_TIMESTAMP, day TEXT);
CREATE TABLE IF NOT EXISTS reports(period TEXT PRIMARY KEY, received INTEGER, spent INTEGER, note TEXT);
`);
// Preserve legacy ticket hashes without ever exposing the ticket URLs.
const legacy = join(root, 'jumat-berkah.sqlite');
db.exec('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)');
if (existsSync(legacy) && !db.prepare("SELECT 1 FROM migrations WHERE name='original'").get()) {
  const old = new DatabaseSync(legacy, { readOnly: true });
  db.exec('BEGIN');
  try {
    const insert = db.prepare(
      "INSERT OR IGNORE INTO tickets(day,token,code,name,guests,present,welcome) VALUES('2026-12-18',?,?,?,?,?,0)",
    );
    for (const r of old.prepare('SELECT * FROM bookings').all())
      insert.run(r.id, randomBytes(6).toString('hex').toUpperCase(), r.name, r.guests, r.present);
    db.exec("INSERT INTO migrations VALUES('original'); COMMIT");
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  } finally {
    old.close();
  }
}
const rows = (sql, ...args) => db.prepare(sql).all(...args);
const get = (sql, ...args) => db.prepare(sql).get(...args);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
function current() {
  const event =
    get('SELECT * FROM events WHERE day>=? ORDER BY day LIMIT 1', today()) ||
    get('SELECT * FROM events ORDER BY day DESC LIMIT 1');
  if (event.day < today() && event.state !== 'cancelled') event.state = 'past';
  return event;
}
function check(test, status = 400) {
  if (!test) throw Object.assign(new Error(), { status });
}
function field(s, n = 120) {
  check(typeof s === 'string' && s.trim() && s.length <= n && !/[\x00-\x1f]/.test(s));
  return s.trim();
}
const hash = (s) => createHash('sha256').update(s).digest();
const kinds = [
  'welcome',
  'buddy',
  'host',
  'family',
  'care',
  'help',
  'give',
  'lend',
  'need',
  'mentor',
  'learn',
  'volunteer',
  'interest',
  'correction',
];
const roles = ['setup', 'greet', 'serve', 'clear', 'photo'];
const limits = new Map();
function limit(ip) {
  const stamp = Date.now();
  if (limits.size > 10000) limits.clear();
  const item = limits.get(ip);
  if (!item || stamp - item.start > 60000) limits.set(ip, { start: stamp, n: 1 });
  else check(++item.n <= 45, 429);
}
export async function community(req, res, path, json) {
  const send = (data) => json(res, 200, data);
  try {
    const auth = req.headers.authorization?.replace(/^Bearer /, '') || '';
    const role = Object.keys(keys).find(
      (k) => keys[k].length >= 20 && timingSafeEqual(hash(auth), hash(keys[k])),
    );
    const operator = path === '/api/organiser';
    if (operator && !role) {
      limit(req.socket.remoteAddress);
      check(false, 401);
    }
    let body = {};
    if (req.method !== 'GET') {
      check(req.headers['content-type']?.startsWith('application/json'), 415);
      check(req.headers['sec-fetch-site'] !== 'cross-site', 403);
      if (!role) limit(req.socket.remoteAddress);
      let length = 0;
      const chunks = [];
      for await (const chunk of req) {
        length += chunk.length;
        check(length <= 4096, 413);
        chunks.push(chunk);
      }
      try {
        body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      } catch {
        check(false);
      }
      check(body && typeof body === 'object');
    }
    const event = current();
    const { day, state } = event;
    if (path === '/api/community' && req.method === 'GET') {
      const join = process.env.KIBAR_VISITBEAT_JOIN || '';
      return send({
        event,
        today: today(),
        join: /^https:\/\/(?:[\w-]+\.)*visitbeat\.com\//.test(join) ? join : null,
        listings: rows(
          "SELECT id,kind,subject FROM requests WHERE status='published' AND kind IN ('give','lend','need','mentor') AND created>datetime('now','-30 days') ORDER BY id DESC",
        ),
        reports: rows('SELECT * FROM reports ORDER BY period DESC LIMIT 12'),
      });
    }
    if (path === '/api/community' && req.method === 'POST') {
      const { kind, subject, contact } = body;
      check(kinds.includes(kind) && body.consent === true);
      check(/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|\+?[\d ()-]{7,24})$/.test(field(contact, 140)));
      if (kind === 'volunteer') check(roles.includes(subject));
      if (kind === 'care') check(subject === 'callback');
      if (kind === 'interest')
        check(
          get(
            "SELECT id FROM requests WHERE id=? AND status='published' AND created>datetime('now','-30 days')",
            Number(subject),
          ),
          409,
        );
      run(
        'INSERT INTO requests(kind,subject,contact,day) VALUES(?,?,?,?)',
        kind,
        field(subject, 160),
        contact.trim(),
        kind === 'volunteer' && state === 'open' ? day : null,
      );
      return send({ ok: true });
    }
    if (path === '/api/events/jumat-berkah/booking') {
      check(
        /^Bearer [a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(
          req.headers.authorization || '',
        ),
        401,
      );
      const token = hash(auth).toString('hex');
      const lookup = () =>
        get(
          'SELECT day,code,name,guests,present,welcome FROM tickets WHERE day=? AND token=?',
          day,
          token,
        );
      if (req.method === 'GET') return send(lookup() || null);
      check(body.day === day && !lookup()?.present, 409);
      if (req.method === 'DELETE') {
        run('DELETE FROM tickets WHERE day=? AND token=?', day, token);
        return send(null);
      }
      check(req.method === 'PUT', 405);
      check(state === 'open', 409);
      check(Number.isInteger(body.guests) && body.guests >= 1 && body.guests <= 99 && !body.present);
      run(
        `INSERT INTO tickets(day,token,code,name,guests,welcome) VALUES(?,?,?,?,?,?)
        ON CONFLICT(day,token) DO UPDATE SET name=excluded.name,guests=excluded.guests,welcome=excluded.welcome`,
        day,
        token,
        randomBytes(6).toString('hex').toUpperCase(),
        field(body.name, 100),
        body.guests,
        Number(body.welcome === true),
      );
      return send(lookup());
    }
    check(operator, 404);
    check(req.method === 'POST', 405);
    const { action } = body;
    if (action === 'request') {
      const row = get('SELECT * FROM requests WHERE id=?', body.id);
      check(row && (row.kind === 'care') === (role === 'care'), 403);
      if (body.status === 'delete') run('DELETE FROM requests WHERE id=?', row.id);
      else {
        check(['new', 'active', 'done', 'published'].includes(body.status));
        if (body.status === 'published') check(['give', 'lend', 'need', 'mentor'].includes(row.kind));
        run('UPDATE requests SET status=? WHERE id=?', body.status, row.id);
      }
    } else if (action !== 'view') {
      check(role === 'admin', 403);
      if (action === 'event') {
        const d = field(body.day, 10),
          dt = new Date(d + 'T12:00Z');
        check(dt.getUTCDay() === 5 && dt.toISOString().slice(0, 10) === d && d >= today());
        check(['open', 'closed', 'cancelled'].includes(body.state));
        check(day < today() || day === d || state === 'cancelled', 409);
        run(
          'INSERT OR REPLACE INTO events VALUES(?,?,?)',
          d,
          body.state,
          body.note ? field(body.note, 180) : '',
        );
      } else if (action === 'arrival') {
        check(day === body.day && day === today() && state !== 'cancelled', 409);
        check(
          run(
            'UPDATE tickets SET present=1,member=? WHERE code=? AND day=? AND present=0',
            Number(body.member === true),
            field(body.code, 12),
            day,
          ).changes === 1,
          409,
        );
      } else if (action === 'report') {
        check(/^\d{4}-(0[1-9]|1[012])$/.test(body.period));
        check([body.received, body.spent].every((v) => Number.isSafeInteger(v) && v >= 0 && v < 1e10));
        run(
          'INSERT OR REPLACE INTO reports VALUES (?,?,?,?)',
          body.period,
          body.received,
          body.spent,
          field(body.note, 180),
        );
      } else if (action === 'withdraw') run('DELETE FROM reports WHERE period=?', body.period);
      else check(false);
    }
    if (role === 'care')
      return send({ role, requests: rows("SELECT * FROM requests WHERE kind='care' ORDER BY id DESC") });
    const active = current();
    const selected = body.filter || active.day;
    send({
      role,
      event: active,
      today: today(),
      selected,
      events: rows('SELECT * FROM events ORDER BY day DESC'),
      tickets: rows(
        'SELECT name,guests,code,present,member,welcome FROM tickets WHERE day=? ORDER BY name',
        selected,
      ),
      requests: rows("SELECT * FROM requests WHERE kind!='care' ORDER BY id DESC"),
      reports: rows('SELECT * FROM reports ORDER BY period DESC'),
    });
  } catch (error) {
    json(res, error.status || 500, { error: true });
  }
}
