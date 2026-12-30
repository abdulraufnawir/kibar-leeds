import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { calendarLink } from '../public/programme.js';

test('community requests, approvals, access boundaries and attendance', async (t) => {
  process.env.KIBAR_DATA = mkdtempSync(join(tmpdir(), 'kibar-test-'));
  const admin = (process.env.KIBAR_ADMIN = randomUUID());
  const care = (process.env.KIBAR_CARE = randomUUID());
  const { community } = await import('../community.mjs');
  const server = createServer((req, res) =>
    community(req, res, req.url, (r, status, v) => {
      r.writeHead(status);
      r.end(JSON.stringify(v));
    }),
  );
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    rmSync(process.env.KIBAR_DATA, { recursive: true });
  });
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-07-02T12:00:00Z') });
  async function call(route, key, method = 'GET', data, expected = 200) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + route, {
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      method,
      body: JSON.stringify(data),
    });
    assert.equal(response.status, expected, route + ' ' + method);
    return response.json();
  }
  const staff = (action, details = {}, key = admin, status) =>
    call('organiser', key, 'POST', { action, ...details }, status);
  const day = '2027-07-02';
  await staff('view', {}, randomUUID(), 401);
  await staff('event', { day, state: 'open' }, care, 403);
  await staff('event', { day, state: 'open' });
  const key = randomUUID();
  const path = 'events/jumat-berkah/booking';
  const booking = { day, name: 'Test guest', guests: 3, welcome: true };
  await call(path, key, 'PUT', { ...booking, present: true }, 400);
  const first = await call(path, key, 'PUT', booking);
  assert.equal((await call(path, key, 'PUT', { ...booking, guests: 2 })).code, first.code);
  assert.equal(await call(path, randomUUID()), null);
  await call(path, key, 'DELETE', { day });
  assert.equal(await call(path, key), null);
  const { code } = await call(path, key, 'PUT', booking);
  const arrival = { day, code, member: true };
  const view = await staff('arrival', arrival);
  assert.equal(view.tickets[0].member, 1);
  assert.equal((await call(path, key)).present, 1);
  await staff('arrival', arrival, admin, 409);
  await call(path, key, 'DELETE', { day }, 409);
  for (const [kind, subject] of [
    ['care', 'callback'],
    ['give', 'Kettle'],
  ]) {
    await call('community', '', 'POST', {
      kind,
      subject,
      contact: kind + '@example.org',
      consent: true,
    });
  }
  const contact = (await staff('view', {}, care)).requests;
  assert.deepEqual(
    contact.map((x) => x.kind),
    ['care'],
  );
  const queue = (await staff('view')).requests;
  assert.deepEqual(
    queue.map((x) => x.kind),
    ['give'],
  );
  await staff('request', { id: contact[0].id, status: 'delete' }, admin, 403);
  assert.equal((await call('community')).listings.length, 0);
  await staff('request', { id: queue[0].id, status: 'published' });
  const result = await call('community');
  assert.equal(result.listings[0].subject, 'Kettle');
  assert.ok(!JSON.stringify(result).includes('example.org'));
  await staff('report', { period: '2027-07', received: 2500, spent: 1500, note: 'Approved' });
  assert.equal((await call('community')).reports[0].received, 2500);
  await staff('event', { day, state: 'cancelled' });
  await call(path, randomUUID(), 'PUT', booking, 409);
  assert.match(decodeURIComponent(calendarLink(day)), /DTSTART:20270702T120000Z/);
  assert.match(decodeURIComponent(calendarLink('2026-12-18')), /DTSTART:20261218T130000Z/);
});
