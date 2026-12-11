import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const directory = new URL('./private/', import.meta.url);
mkdirSync(directory, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(fileURLToPath(new URL('jumat-berkah.sqlite', directory)));
db.exec('CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, name TEXT NOT NULL, guests INTEGER NOT NULL, present INTEGER NOT NULL DEFAULT 0)');
const read = db.prepare('SELECT name, guests, present FROM bookings WHERE id = ?');
const save = db.prepare('INSERT INTO bookings (id,name,guests,present) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, guests=excluded.guests, present=max(present,excluded.present)');
const remove = db.prepare('DELETE FROM bookings WHERE id = ?');

export async function eventBooking(request, response) {
  const reply = (code, value) => {
    response.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    response.end(JSON.stringify(value));
  };
  const match = /^Bearer ([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(request.headers.authorization || '');
  if (!match) return reply(401, null);
  const id = createHash('sha256').update(match[1]).digest('hex');
  if (request.method === 'GET') return reply(200, read.get(id) ?? null);
  if (request.method === 'DELETE') {
    remove.run(id);
    return reply(200, null);
  }
  if (request.method !== 'PUT') return reply(405, null);
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2048) return reply(413, null);
    chunks.push(chunk);
  }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString()); } catch { return reply(400, null); }
  const name = typeof data?.name === 'string' ? data.name.trim() : '';
  if (!name || name.length > 100 || !Number.isInteger(data.guests) || data.guests < 1 || data.guests > 99 ||
      typeof data.present !== 'boolean') return reply(400, null);
  save.run(id, name, data.guests, Number(data.present));
  reply(200, read.get(id));
}
