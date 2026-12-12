import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
const cache = new Map();
const pending = new Map();
const week = 7 * 24 * 3600;
const agent = 'KIBARLeeds/1.0 (+https://github.com/abdulraufnawir/kibar-leeds)';

// Restrict on-demand requests to the directory's Yorkshire map, with a margin for the viewport.
function withinRegion(z, x, y) {
  if (z < 8 || z > 18) return false;
  const scale = 2 ** z;
  const col = lon => scale * (lon + 180) / 360;
  const row = lat => scale * (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;
  return x >= col(-2.7) - 4 && x <= col(0.4) + 4 && y >= row(54.6) - 4 && y <= row(53.25) + 4;
}

async function loadTile(key) {
  const { stdout } = await run('curl', [
    '--fail', '--silent', '--max-time', '9', '--user-agent', agent,
    'https://tile.openstreetmap.org/' + key,
  ], { encoding: 'buffer', maxBuffer: 512 * 1024 });
  if (stdout.toString('hex', 0, 8) !== '89504e470d0a1a0a') throw new Error('Invalid tile');
  const tile = { image: stdout, expires: Date.now() + week * 1000 };
  if (cache.size >= 512) cache.delete(cache.keys().next().value);
  cache.set(key, tile);
  return tile;
}

export async function serveTile(path, response) {
  const match = /^\/api\/map\/((\d{1,2})\/(\d{1,6})\/(\d{1,6})\.png)$/.exec(path);
  if (!match || !withinRegion(...match.slice(2).map(Number))) return response.writeHead(404).end();
  const key = match[1];
  let tile = cache.get(key);
  if (!tile || tile.expires <= Date.now()) {
    if (!pending.has(key)) {
      if (pending.size >= 24) return response.writeHead(503).end();
      pending.set(key, loadTile(key).finally(() => pending.delete(key)));
    }
    try {
      tile = await pending.get(key);
    } catch {
      if (!tile) return response.writeHead(502).end();
    }
  }
  response.writeHead(200, {
    'Content-Type': 'image/png',
    'Cache-Control': 'public, max-age=' + Math.max(0, Math.floor((tile.expires - Date.now()) / 1000)),
  });
  response.end(tile.image);
}
