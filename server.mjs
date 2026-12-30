import { serveTile } from './map.mjs';
import { community } from './community.mjs';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const root = fileURLToPath(new URL('./public', import.meta.url));
const timetable = 'https://leedsgrandmosque.com/prayer-times/';
const prayerIds = ['fajr', 'shuruq', 'duhur', 'asr', 'maghreb', 'ishaa'];
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8',
};
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
});
const londonDate = () => dateFormat.format(new Date());
const isTime = value => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const whatsapp = /^\+?[1-9]\d{6,14}$/.test(process.env.KIBAR_WHATSAPP_NUMBER ?? '')
  ? process.env.KIBAR_WHATSAPP_NUMBER.replace('+', '') : null;
let cache;
let refresh;

async function getTimetable() {
  if (cache?.schedule.date === londonDate() && cache.expires > Date.now()) return cache.schedule;
  if (!refresh) {
    refresh = (async () => {
      const { stdout } = await run('curl', [
        '--fail', '--silent', '--show-error', '--max-time', '12',
        '--proto', '=https', '--', timetable,
      ], { maxBuffer: 2_000_000 });
      const payload = stdout.match(/window\.MawaqitSchedule\s*=\s*(\{[^\r\n]+\});/)?.[1];
      const raw = JSON.parse(payload ?? 'null');
      if (raw?.date !== londonDate() || raw.timezone !== 'Europe/London' ||
          ![raw.slugs, raw.adhan, raw.iqama].every(Array.isArray)) {
        throw new Error('Current Leeds timetable unavailable');
      }
      const prayers = prayerIds.map(id => {
        const index = raw.slugs.indexOf(id);
        if (!isTime(raw.adhan[index])) throw new Error('Incomplete Leeds timetable');
        return { id, adhan: raw.adhan[index], iqama: isTime(raw.iqama[index]) ? raw.iqama[index] : null };
      });
      const friday = raw.jumuah;
      const schedule = {
        date: raw.date, timezone: raw.timezone, prayers,
        jumuah: isDate(friday?.date) && isTime(friday?.iqama)
          ? { date: friday.date, time: friday.iqama, second: isTime(friday.second) ? friday.second : null }
          : null,
      };
      cache = { schedule, expires: Date.now() + 300_000 };
      return schedule;
    })().finally(() => { refresh = null; });
  }
  try {
    return await refresh;
  } catch (error) {
    if (cache?.schedule.date === londonDate()) return cache.schedule;
    throw error;
  }
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': types['.json'], 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

createServer(async (request, response) => {
  const route = request.url?.split('?')[0];
  if (['/api/community','/api/organiser','/api/events/jumat-berkah/booking'].includes(route)) {
    return community(request,response,route,json);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const { pathname } = new URL(request.url, 'http://localhost');
    if (pathname.startsWith('/api/map/')) return await serveTile(pathname, response);
    if (pathname === '/api/prayer-times') {
      try {
        json(response, 200, await getTimetable());
      } catch {
        json(response, 503, { source: timetable });
      }
      return;
    }
    if (pathname === '/api/contact') {
      json(response, 200, { whatsapp });
      return;
    }
    const file = resolve(root, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    const info = await stat(file);
    const type = types[extname(file)];
    if (!info.isFile() || !type) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': type.startsWith('text/html') ? 'no-cache' : 'public, max-age=3600',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    if (response.headersSent) response.destroy();
    else response.writeHead(404).end();
  }
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
  console.log('KIBAR Leeds available on port ' + (process.env.PORT || 3000));
});
