import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../public/', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const pages = {
  index: ['next-prayer-summary', 'day-info'],
  kegiatan: ['program', 'program-rutin'],
  ibadah: ['jadwal', 'tempat', 'map', 'suggestion-form'],
  layanan: ['layanan', 'paths', 'service'],
  tentang: ['komunitas', 'struktur'],
  gabung: ['gabung', 'join-form'],
};

test('each section lives on its dedicated page and local resources resolve', () => {
  const ids = new Set();
  for (const [name, sections] of Object.entries(pages)) {
    const html = read(name + '.html');
    assert.equal(html.match(/<h1\b/g)?.length, 1, name);
    for (const section of sections) assert.ok(html.includes('id="' + section + '"'), section);
    for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
      if (id === 'main') continue;
      assert.ok(!ids.has(id), 'duplicate section: ' + id);
      ids.add(id);
    }
    for (const [, path] of html.matchAll(/(?:src|href)="\/([^"?#]+)/g)) {
      assert.ok(existsSync(new URL(path, root)), path);
    }
  }
});

test('old bookmarks reach the new pages without adding a history entry', () => {
  const script = read('bookmarks.js');
  for (const [hash, page] of Object.entries({
    'program-rutin': 'kegiatan', program: 'kegiatan', jadwal: 'ibadah', tempat: 'ibadah',
    struktur: 'tentang', komunitas: 'tentang', gabung: 'gabung', welcome: 'layanan',
    volunteer: 'layanan', family: 'layanan', care: 'layanan', give: 'layanan',
    main: null, unknown: null,
  })) {
    let result;
    const location = { hash: '#' + hash, search: '?ref=test', replace: url => { result = url; } };
    runInNewContext(script, { location, window: { addEventListener() {} } });
    assert.equal(result, page ? '/' + page + '.html?ref=test#' + hash : undefined);
  }
});
