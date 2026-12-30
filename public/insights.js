import { scanTicket } from './scanner.js';
let stopScanner;
import { memberNames } from './members.js';
import { escapeHTML as esc, tasks, eventLabel } from './programme.js';
const $ = (id) => document.getElementById(id);
const desk = $('desk');
let key = '',
  data,
  filter = '',
  timer,
  names = [];
const scan = new URLSearchParams(location.hash.slice(1)).get('arrival');
if (scan) history.replaceState(null, '', location.pathname);
const kinds = {
  buddy: 'Teman baru',
  host: 'Pendamping',
  family: 'Keluarga',
  care: 'Peduli',
  help: 'Tawaran bantuan',
  give: 'Gratis',
  lend: 'Pinjaman',
  need: 'Dicari',
  mentor: 'Mentor',
  learn: 'Belajar',
  volunteer: 'Relawan',
  interest: 'Permintaan kontak',
  correction: 'Koreksi',
};
const states = { new: 'Baru', active: 'Diproses', done: 'Selesai', published: 'Terbit' };
const metric = (n, label) => `<div><b>${n}</b>${label}</div>`;
const panel = (title, contents) => `<section class="panel"><h2>${title}</h2>${contents}</section>`;
function logout() {
  stopScanner?.();
  key = '';
  data = null;
  names = [];
  filter = '';
  desk.replaceChildren();
  $('login').hidden = false;
  $('logout').hidden = true;
  $('message').textContent = '';
  clearTimeout(timer);
}
$('logout').onclick = logout;
window.addEventListener('pagehide', logout);
async function request(action = 'view', values = {}) {
  const session = key;
  const expanded = [...desk.querySelectorAll('details')].map((d) => d.open);
  $('message').textContent = 'Memuat…';
  try {
    const res = await fetch('/api/organiser', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, filter, ...values }),
    });
    if (session !== key) return;
    if (res.status === 401) {
      logout();
      throw Error('Kunci tidak sesuai.');
    }
    if (res.status === 409)
      throw Error('Periksa tanggal, status acara, atau kehadiran yang sudah tercatat. Muat ulang data.');
    if (!res.ok) throw Error('Gagal menyimpan. Periksa isian dan tanggal Jumat.');
    const result = await res.json();
    if (session !== key) return;
    data = result;
    $('login').hidden = true;
    $('logout').hidden = false;
    render();
    if (scan && $('find') && action === 'view' && !filter && /^[A-F0-9]{12}$/.test(scan)) {
      $('find').value = scan;
      $('find').dispatchEvent(new Event('input', { bubbles: true }));
      $('find').scrollIntoView({ block: 'center' });
    }
    desk.querySelectorAll('details').forEach((d, i) => (d.open = !!expanded[i]));
    $('message').textContent = action === 'view' ? '' : 'Tersimpan.';
    clearTimeout(timer);
    timer = setTimeout(logout, 15 * 60 * 1000);
  } catch (e) {
    $('message').textContent = e.message;
  }
}
$('login').querySelector('form').onsubmit = (e) => {
  e.preventDefault();
  key = e.target.elements.key.value.trim();
  e.target.reset();
  request();
};
function render() {
  stopScanner?.();
  const list = data.requests;
  const inbox = panel(
    data.role === 'care' ? 'Peduli · permintaan pribadi' : 'Permintaan warga',
    `
    <p>${list.filter((x) => x.status === 'new').length} baru · <button data-refresh>Muat ulang</button></p>
    <label>Saring layanan<select id="category"><option value="">Semua</option>${[...new Set(list.map((x) => x.kind))].map((k) => `<option value="${k}">${kinds[k]}</option>`).join('')}</select></label>
    ${
      list
        .map(
          (
            x,
          ) => `<article class="entry" data-kind="${x.kind}"><small>#${x.id} · ${x.created} UTC · ${states[x.status]}</small>
      <p><b>${kinds[x.kind]}</b> · ${esc(tasks[x.subject]?.[0] || x.subject)} ${x.day ? ' · ' + x.day : ''}</p><p>${esc(x.contact)}</p>
      <button data-id="${x.id}" data-status="active">Proses</button>
      ${['give', 'lend', 'need', 'mentor'].includes(x.kind) ? `<button data-id="${x.id}" data-status="published">Terbitkan judul</button>` : ''}
      <button data-id="${x.id}" data-status="done">Selesai & tarik</button>
      <button data-id="${x.id}" data-status="delete">Hapus</button></article>`,
        )
        .join('') || '<p>Belum ada permintaan.</p>'
    }`,
  );
  if (data.role === 'care') {
    desk.innerHTML = inbox;
    return;
  }
  const { tickets, event, events, selected, today } = data;
  const totals = tickets.reduce(
    (a, x) => [a[0] + x.guests, a[1] + x.present * x.guests, a[2] + x.member, a[3] + x.welcome],
    [0, 0, 0, 0],
  );
  const canCheck = selected === event.day && today === selected && event.state !== 'cancelled';
  desk.innerHTML =
    panel(
      'Jum’at Berkah',
      `
    <label>Agenda · waktu Leeds<select id="dates">${events.map((x) => `<option ${x.day === selected ? 'selected' : ''} value="${x.day}">${x.day} · ${esc(eventLabel(x, false))}</option>`).join('')}</select></label>
    <div class="metrics">${metric(totals[0], 'Peserta')}${metric(totals[1], 'Hadir')}${metric(totals[2], 'Kartu diperiksa')}${metric(totals[3], 'Tiket disambut')}</div>
    <p>${tickets.length} tiket · <button data-refresh>Muat ulang</button> <button id="download">Unduh CSV</button></p>
    <details><summary>Atur agenda dan pengumuman</summary>
    <p>Woodsley Terrace Park · 13.00. Satu jadwal aktif. Untuk pindah tanggal, batalkan jadwal lama dahulu. Peserta perlu mendaftar ulang.</p>
    <form id="event"><label>Hari Jumat<input type="date" name="day" min="${today}" value="${event.day >= today ? event.day : ''}" required></label>
    <label>Status<select name="state">${['open', 'closed', 'cancelled'].map((s) => `<option value="${s}" ${s === event.state ? 'selected' : ''}>${eventLabel({ state: s }, false)}</option>`).join('')}</select></label>
    <label>Catatan publik, misalnya perubahan karena cuaca<input maxlength="180" name="note" value="${esc(event.note)}"></label>
    <button>Terbitkan agenda</button></form></details>`,
    ) +
    panel(
      'Kehadiran',
      `<p>Periksa kode tiket. Satu tiket mewakili seluruh rombongan. Kartu VisitBeat bersifat opsional. Periksa kartu di <a href="https://visitbeat.com/app.html" target="_blank" rel="noreferrer">VisitBeat →</a> lalu tandai satu pemegang kartu per tiket. Catatan di sini terpisah dari saldo dan stempel.</p>
    ${canCheck ? '' : '<p>Konfirmasi kehadiran tersedia pada hari acara.</p>'}
    <details><summary>Cek daftar anggota VisitBeat</summary>
    <p>Di <a href="https://visitbeat.com/app.html#customers" target="_blank" rel="noreferrer">Customers →</a> pilih Download member list (CSV). Nama hanya dibaca di perangkat ini sampai keluar. Cocokkan dengan kartu sebelum konfirmasi. Nama sama belum membuktikan kehadiran.</p>
    <label>CSV VisitBeat<input type="file" id="members" accept=".csv,text/csv"></label>
    <label>Cari nama anggota<input type="search" id="member-search"></label><output id="matches">${names.length} nama</output>
    </details>
    <button hidden id="scan">Pindai tiket QR</button><video id="reader" hidden playsinline muted style="width:100%;max-height:320px"></video>
    <label>Cari kode atau nama<input id="find" type="search"></label><output id="found"></output>
    ${tickets
      .map(
        (
          x,
        ) => `<article class="entry" data-search="${esc(x.code + ' ' + x.name)}"><b>${esc(x.name)}</b> · ${x.guests} orang · ${x.code} ${x.welcome ? '· Sambut warga baru' : ''}
      ${x.present ? '<p>Hadir' + (x.member ? ' · Kartu diperiksa' : '') + '</p>' : canCheck ? `<form data-code="${x.code}"><label class="tick"><input type="checkbox" name="member">Kartu VisitBeat diperiksa</label><button>Konfirmasi hadir</button></form>` : ' · Belum hadir'}</article>`,
      )
      .join('')}`,
    ) +
    panel(
      'Minat relawan',
      Object.entries(tasks)
        .map(
          ([id, [name]]) =>
            `<p>${name} · ${list.filter((x) => x.kind === 'volunteer' && x.subject === id && (!x.day || x.day === selected) && x.status !== 'done').length}</p>`,
        )
        .join(''),
    ) +
    inbox +
    panel(
      'Transparansi',
      `<p>Hanya terbitkan angka yang sudah disetujui. Laporan baru untuk bulan yang sama menggantikan laporan sebelumnya.</p>
  ${data.reports.map((r) => `<p>${r.period} · £${r.received / 100} / £${r.spent / 100} · ${esc(r.note)} <button data-withdraw="${r.period}">Tarik laporan</button></p>`).join('')}
  <form id="report"><label>Bulan<input type="month" name="period" required></label><label>Pemasukan (£)<input name="received" type="number" min="0" step=".01" required></label><label>Pengeluaran (£)<input name="spent" type="number" min="0" step=".01" required></label><label>Ringkasan publik<input name="note" required maxlength="180"></label><button>Terbitkan laporan</button></form>`,
    );
  stopScanner = scanTicket($('scan'), $('reader'), $('find'), $('message'));
}
desk.oninput = (e) => {
  if (e.target.id === 'member-search') {
    const term = e.target.value.toLowerCase().trim();
    const matches = term.length >= 2 ? names.filter((n) => n.toLowerCase().includes(term)) : [];
    $('matches').textContent =
      term.length < 2
        ? 'Ketik minimal dua huruf'
        : matches.slice(0, 15).join(' · ') || 'Tidak ada nama yang cocok';
  }
  if (e.target.id === 'find')
    desk
      .querySelectorAll('[data-search]')
      .forEach(
        (row) =>
          (row.hidden = !row.dataset.search.toLowerCase().includes(e.target.value.toLowerCase().trim())),
      );
  if (e.target.id === 'category')
    desk
      .querySelectorAll('[data-kind]')
      .forEach((row) => (row.hidden = !!e.target.value && row.dataset.kind !== e.target.value));
  if (e.target.id === 'find')
    $('found').textContent = desk.querySelector('[data-search]:not([hidden])')
      ? ''
      : 'Tiket tidak ditemukan untuk tanggal ini.';
};
desk.onchange = async (e) => {
  if (e.target.id === 'members') {
    names = [];
    try {
      const file = e.target.files[0];
      if (!file || file.size > 4000000) throw Error();
      const csv = await file.text();
      if (!e.target.isConnected) return;
      names = memberNames(csv);
      $('matches').textContent = names.length + ' nama';
    } catch {
      if ($('matches'))
        $('matches').textContent = 'Pilih CSV maksimal 4 MB dengan kolom Name atau Member Name.';
    }
    e.target.value = '';
  }
  if (e.target.id === 'dates') {
    filter = e.target.value;
    request();
  }
};
desk.onclick = (e) => {
  const { status, id, refresh, withdraw } = e.target.dataset;
  if (refresh !== undefined) request();
  if (withdraw && confirm('Tarik laporan?')) request('withdraw', { period: withdraw });
  if (status) {
    if (status === 'published' && !confirm('Judul bebas dari data pribadi dan layak dipublikasikan?'))
      return;
    if (status === 'delete' && !confirm('Hapus permintaan dan kontak secara permanen?')) return;
    request('request', { id: Number(id), status });
  }
  if (e.target.id === 'download') {
    const values = data.tickets.map((x) => [x.name, x.guests, x.present, x.member, x.welcome]);
    const csv = [
      'Name,Guests,Checked in,Pass seen,Welcome',
      ...values.map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^([\s]*[+@=-])/, "'$1")
                .replaceAll('"', '""') +
              '"',
          )
          .join(','),
      ),
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'KIBAR-' + data.selected + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
};
desk.onsubmit = (e) => {
  e.preventDefault();
  const form = e.target;
  const values = Object.fromEntries(new FormData(form));
  if (form.dataset.code)
    request('arrival', { day: data.selected, code: form.dataset.code, member: !!values.member });
  if (form.id === 'event' && confirm('Terbitkan perubahan untuk semua warga?')) {
    filter = '';
    request('event', values);
  }
  if (form.id === 'report' && confirm('Terbitkan ringkasan ini?'))
    request('report', {
      ...values,
      received: Math.round(100 * values.received),
      spent: Math.round(100 * values.spent),
    });
};
