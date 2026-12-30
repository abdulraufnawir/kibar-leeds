import { escapeHTML as esc, calendarLink, eventLabel, tasks } from './programme.js';
const $ = (id) => document.getElementById(id);
const en = () => document.documentElement.lang === 'en';
const t = (id, english) => (en() ? english : id);
const paths = {
  welcome: ['Menyambut', 'Welcome', 'Baru di Leeds', 'New to Leeds'],
  family: ['Keluarga', 'Families', 'TPA dan anak', 'Classes and children'],
  food: ['Belanja', 'Food guide', 'Halal dan bahan dapur', 'Halal and groceries'],
  buddy: ['Teman pertama', 'Find a buddy', 'Berkenalan', 'Meet someone'],
  care: ['Peduli', 'Care', 'Bantuan pribadi', 'Private support'],
  give: ['Berbagi', 'Share', 'Barang dan pinjaman', 'Give or lend'],
  learn: ['Mentoring', 'Mentoring', 'Belajar bersama', 'Share skills'],
  volunteer: ['Relawan', 'Volunteer', 'Bantu acara', 'Help at lunch'],
  reports: ['Transparansi', 'Reports', 'Laporan keuangan', 'Financial reports'],
};
const symbols = {
  welcome: 'house', family: 'buddy', food: 'food', buddy: 'volunteer', care: 'care',
  give: 'give', learn: 'quran', volunteer: 'volunteer', reports: 'reports',
};
const extra = {
  correction: ['Koreksi lokasi', 'Report a change'],
  interest: ['Hubungi pemilik', 'Contact the poster'],
};
let data, selected, interest;
const link = (url, title) =>
  `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} →</a>`;
const option = (key, title) => `<option value="${key}">${esc(title)}</option>`;
const choices = (items) => items.map(([key, ...pair]) => option(key, t(...pair))).join('');
const steps = [
  [
    'Sebelum berangkat',
    'Before you travel',
    'Periksa persyaratan perjalanan dan simpan alamat tempat tinggal pertama.',
    'Check entry requirements and save your first accommodation address.',
    'https://www.gov.uk/check-uk-visa',
    'GOV.UK',
  ],
  [
    'Hari pertama',
    'First day',
    'Rencanakan perjalanan pulang dan temukan halte terdekat.',
    'Plan your trip home and find the nearest stop.',
    'https://www.wymetro.com/',
    'West Yorkshire Metro',
  ],
  [
    'Pekan pertama',
    'First week',
    'Cari dan daftar ke klinik dokter umum (GP).',
    'Find and register with a local GP.',
    'https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/',
    'NHS',
  ],
  [
    'Bulan pertama',
    'First month',
    'Kenali seorang warga sebelum datang ke acara pertama.',
    'Meet a local member before your first event.',
    '#buddy',
    'KIBAR',
  ],
];
function guide() {
  return steps
    .map(
      ([a, b, c, d, url, label], i) =>
        `<article><label class="tick"><input type="checkbox" data-step="${i}">${t(a, b)}</label><p>${t(c, d)}</p>${url[0] === '#' ? `<a class="text-link" href="#buddy">${t('Teman pertama', 'Find a buddy')} →</a>` : link(url, label)}</article>`,
    )
    .join('');
}
function sharing(mentors) {
  const list = (data?.listings || []).filter((x) => (x.kind === 'mentor') === mentors);
  const labels = {
    give: ['Gratis', 'Free'],
    lend: ['Dipinjamkan', 'To lend'],
    need: ['Dicari', 'Wanted'],
    mentor: ['Mentor', 'Mentor'],
  };
  return list.length
    ? list
        .map(
          (x) =>
            `<article><small>${t(...labels[x.kind])}</small><h3>${esc(x.subject)}</h3><button class="text-link" data-interest="${x.id}">${t('Minta dihubungkan', 'Request introduction')} →</button></article>`,
        )
        .join('')
    : `<p>${t('Belum ada penawaran yang disetujui. Jadilah yang pertama.', 'No approved offers yet. You can add the first one.')}</p>`;
}
function food() {
  return [
    ['Nando’s · Cardigan Fields', 'Kirkstall Road, LS4 2DG'],
    ['Nando’s · The Light', 'The Headrow, LS1 8TL'],
    ['Sing Kee Oriental Supermarket', '9 Pilot Street, Leeds'],
  ]
    .map(
      ([name, address], i) =>
        `<article><small>${i === 2 ? t('Bahan makanan Asia · cek label halal', 'Asian groceries · check halal labels') : t('Halal-friendly menurut Nando’s', 'Halal-friendly per Nando’s')}</small><h3>${name}</h3><p>${address}</p>${link(i === 2 ? 'https://www.singkeefoods.co.uk/' : 'https://www.nandos.co.uk/halal', t('Sumber', 'Source'))} · ${link('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(name + ' ' + address + ' Leeds'), t('Peta', 'Map'))}</article>`,
    )
    .join('');
}
function content(k) {
  const info = {
    welcome: [
      'Centang langkah yang sudah selesai. Progres tersimpan di perangkat ini.',
      'Tick off your first steps. Progress stays on this device.',
    ],
    buddy: [
      'Untuk usia 18+. Panitia meminta persetujuan kedua pihak sebelum memperkenalkan. Pertemuan pertama di tempat umum.',
      'For adults 18+. Coordinators ask both people before introductions. Meet in public the first time.',
    ],
    family: [
      'Orang tua dapat menanyakan kelas Al-Qur’an, kelompok usia, atau kegiatan liburan. Gunakan kontak orang dewasa saja.',
      'Parents can ask about Quran classes, age groups or holiday activities. Use adult contact details only.',
    ],
    care: [
      'Minta koordinator Peduli menghubungi Anda secara pribadi. Jangan tulis rincian masalah. Layanan ini tidak dipantau setiap saat. Darurat di UK? Hubungi 999.',
      'Ask the care coordinator for a private callback. Leave out sensitive details. This inbox is not continuously monitored. UK emergency? Call 999.',
    ],
    give: [
      'Bagikan atau pinjamkan barang. Hanya judul yang disetujui akan tampil selama 30 hari. Jangan cantumkan alamat atau kontak di judul.',
      'Offer or request items. Approved titles appear for 30 days. Leave addresses and contact details out of titles.',
    ],
    learn: [
      'Temukan mentor atau tawarkan sesi berbagi ilmu. Untuk dewasa. Topik yang ditawarkan dapat tampil selama 30 hari setelah ditinjau.',
      'Find a mentor or offer a session. Adults only. Approved offers appear for 30 days.',
    ],
    volunteer: [
      'Pilih satu tugas. Panitia akan mengatur jadwal bersama Anda sebelum bertugas.',
      'Choose a task. The team will confirm timing with you before you volunteer.',
    ],
    food: [
      'Periksa cabang, menu dan label sebelum membeli. Sumber diperiksa 24 Desember 2026.',
      'Check branch, menu and packaging before buying. Sources checked 24 December 2026.',
    ],
    reports: [
      'Ringkasan dalam pound sterling yang diterbitkan pengurus.',
      'Monthly totals in pounds sterling published by organisers.',
    ],
    correction: ['Sertakan nama tempat dan sumber terbaru.', 'Include the venue and updated source.'],
    interest: [
      'Panitia akan meminta izin kedua pihak sebelum menghubungkan.',
      'Coordinators will ask both parties before making an introduction.',
    ],
  };
  const modes = {
    buddy: [
      ['buddy', 'Saya ingin dikenalkan', 'Introduce me'],
      ['host', 'Saya bisa mendampingi', 'I can welcome someone'],
    ],
    care: [
      ['care', 'Minta dihubungi', 'Request a callback'],
      ['help', 'Saya bisa membantu', 'I can help'],
    ],
    give: [
      ['give', 'Berikan gratis', 'Give away'],
      ['lend', 'Pinjamkan', 'Lend'],
      ['need', 'Cari barang', 'Request an item'],
    ],
    learn: [
      ['learn', 'Cari mentor', 'Find a mentor'],
      ['mentor', 'Tawarkan mentoring', 'Offer mentoring'],
    ],
  };
  const subjects = {
    family: [
      ['TPA', 'Kelas TPA', 'Quran classes'],
      ['holiday', 'Liburan sekolah', 'School holidays'],
      ['family', 'Pertemuan keluarga', 'Family gatherings'],
    ],
    volunteer: Object.entries(tasks).map(([key, v]) => [key, ...v]),
    buddy: [
      ['social', 'Teman acara pertama', 'First event companion'],
      ['settling', 'Pendamping warga baru', 'Settling into Leeds'],
      ['family', 'Kenalan sesama orang tua', 'Meet other parents'],
    ],
    care: [['callback', 'Hubungi secara pribadi', 'Private contact']],
  };
  let side = '';
  if (k === 'family')
    side =
      link(
        'https://www.leeds.gov.uk/schools-and-education/school-admissions',
        t('Pendaftaran sekolah', 'School admissions'),
      ) +
      '<br>' +
      link(
        'https://www.leeds.gov.uk/children-and-families',
        t('Layanan keluarga Leeds', 'Leeds family services'),
      );
  if (k === 'care') side = link('https://111.nhs.uk/', 'NHS 111');
  if (k === 'volunteer')
    side =
      data?.event.state === 'open'
        ? 'Jum’at Berkah · ' + data.event.day
        : t('Daftar minat untuk acara berikutnya', 'Register interest for the next event');
  if (k === 'interest') side = esc(data?.listings.find((x) => x.id === interest)?.subject);
  const readOnly = ['reports', 'food', 'welcome'].includes(k);
  const focus =
    k === 'reports'
      ? (data?.reports || [])
          .map(
            (r) =>
              `<article><strong>${esc(r.period)}</strong><p>${t('Pemasukan', 'Income')} £${(r.received / 100).toFixed(2)} · ${t('Pengeluaran', 'Spent')} £${(r.spent / 100).toFixed(2)}</p>${esc(r.note)}</article>`,
          )
          .join('') || t('Belum ada laporan yang diterbitkan.', 'No reports published yet.')
      : k === 'welcome'
        ? guide()
        : k === 'food'
          ? food()
          : '';
  const field = subjects[k]
    ? `<select name="subject">${choices(subjects[k])}</select>`
    : k === 'interest'
      ? `<input type="hidden" name="subject" value="${interest}">`
      : `<input name="subject" maxlength="160" required>`;
  return `<div class="hub-intro">
    <a class="all-services" href="#layanan"><svg class="icon" aria-hidden="true"><use href="/media/icons.svg#forward"/></svg>${t('Semua layanan', 'All services')}</a>
    <h3>${t(...(paths[k] || extra[k]))}</h3><p>${t(...info[k])}</p>${side}
  ${['give', 'learn'].includes(k) ? '<div class="offers">' + sharing(k === 'learn') + '</div>' : ''}</div>
  ${
    readOnly
      ? '<div class="steps">' + focus + '</div>'
      : `<form class="service-form">
  ${modes[k] ? `<label>${t('Pilihan', 'I would like to')}<select name="kind">${choices(modes[k])}</select></label>` : `<input type="hidden" name="kind" value="${k}">`}
  ${k === 'interest' || k === 'care' ? field : `<label>${k === 'give' ? t('Nama barang', 'Item title') : k === 'learn' ? t('Topik', 'Topic') : k === 'correction' ? t('Lokasi dan koreksi', 'Location and correction') : t('Kebutuhan atau tugas', 'Topic or task')}${field}</label>`}
  <label>${t('Email atau nomor WhatsApp', 'Email or WhatsApp')}<input name="contact" required maxlength="140" autocomplete="off"></label>
  <label class="tick"><input required type="checkbox">${t('Saya setuju kontak saya disimpan untuk ditindaklanjuti oleh koordinator KIBAR. Kontak tidak ditampilkan di website.', 'I agree to KIBAR storing my contact for coordinator follow-up. My contact stays off the public website.')}</label>
  <button class="button button-green">${t('Kirim ke pengurus', 'Send to organisers')} →</button>
  <output role="status"></output></form>`
  }`;
}
function renderHub() {
  if (!$('paths')) return;
  const box = $('service');
  box.hidden = !selected;
  $('paths').hidden = Boolean(selected);
  if (!selected) {
    box.replaceChildren();
    $('paths').innerHTML = Object.entries(paths)
      .map(([key, pair]) =>
        `<a href="#${key}">
          <svg class="sketch" aria-hidden="true"><use href="/media/community-icons.svg#${symbols[key]}"/></svg>
          <div><b>${t(...pair)}</b><small>${t(...pair.slice(2))}</small></div>
          <svg class="icon" aria-hidden="true"><use href="/media/icons.svg#forward"/></svg>
        </a>`)
      .join('');
    return;
  }
  $('paths').replaceChildren();
  box.innerHTML = content(selected);
  box.querySelectorAll('[data-step]').forEach((input) => {
    const key = 'leeds-step-' + input.dataset.step;
    try {
      input.checked = localStorage.getItem(key) === '1';
    } catch {}
    input.onchange = () => {
      try {
        localStorage.setItem(key, input.checked ? '1' : '0');
      } catch {}
    };
  });
  const form = box.querySelector('form');
  if (!form) return;
  if (selected === 'correction')
    try {
      form.elements.subject.value = (sessionStorage.getItem('fixPlace') || '') + ' · ';
    } catch {}
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector('button');
    submit.disabled = true;
    const output = form.querySelector('output');
    try {
      const res = await fetch('/api/community', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), consent: true }),
      });
      if (!res.ok) throw Error();
      form.reset();
      output.textContent = t(
        'Permintaan diterima pengurus.',
        'Your request is in the organisers’ inbox.',
      );
      form.replaceChildren(output);
    } catch {
      submit.disabled = false;
      output.textContent = t(
        'Belum terkirim. Periksa kontak dan coba lagi.',
        'Not sent. Check your contact and try again.',
      );
    }
  };
}
function navigate() {
  const hash = location.hash.slice(1);
  selected =
    Object.hasOwn(paths, hash) || hash === 'correction'
      ? hash
      : hash === 'interest' && interest
        ? hash
        : null;
  renderHub();
  if (selected) {
    $('service').tabIndex = -1;
    $('service').focus({ preventScroll: true });
    $('service').scrollIntoView({ block: 'start' });
  }
}
if ($('service')) $('service').onclick = (e) => {
  const id = e.target.dataset.interest;
  if (id) {
    interest = Number(id);
    location.hash = 'interest';
  }
};
if ($('service')) window.addEventListener('hashchange', navigate);
function renderDay() {
  if (!data) return;
  const { event } = data;
  const fmt = (day) =>
    new Date(day + 'T12:00Z').toLocaleDateString(en() ? 'en-GB' : 'id-ID', {
      dateStyle: 'long',
      timeZone: 'Europe/London',
    });
  if ($('today-date')) $('today-date').textContent = fmt(data.today);
  const label = eventLabel(event, en());
  const date = fmt(event.day);
  const time = document.querySelector('.event-image time');
  const story = document.querySelector('.story:nth-child(2)');
  const message = event.state === 'past'
    ? t('Jadwal makan siang berikutnya belum diumumkan.', 'The next lunch date is to be confirmed.')
    : date + ' · 13:00 · ' + label;
  if (time) {
    time.dateTime = event.day;
    time.innerHTML = '<strong>' + event.day.slice(-2) + '</strong>' +
      new Date(event.day + 'T12:00Z')
        .toLocaleString(en() ? 'en-GB' : 'id-ID', { month: 'short' })
        .toUpperCase();
    document.querySelector('.event-content p:nth-of-type(2) span').textContent =
      date + ' · 13:00 · ' + label;
    const update = $('event-update');
    update.textContent = event.state === 'past' ? message : '';
    if (event.state === 'open') {
      update.innerHTML = `<a class="text-link" download="KIBAR.ics" href="${calendarLink(event.day)}">${t('Tambahkan ke kalender', 'Add to calendar')} ↓</a>`;
    }
  }
  if (story) {
    story.querySelector('.eyebrow span').textContent = event.state === 'open'
      ? date : t('Makan siang bersama', 'Community lunch');
    story.querySelector('.hero-description').textContent = event.state === 'open'
      ? t('Makan siang di Woodsley Terrace Park, Leeds, pukul 13.00.',
          'Lunch at Woodsley Terrace Park, Leeds, from 13:00.')
      : t('Silaturahmi dan makan siang bersama warga Indonesia di Leeds.',
          'A community lunch for Indonesians in Leeds.');
  }
  if ($('day-info')) $('day-info').textContent = message;
}
async function refresh() {
  try {
    const r = await fetch('/api/community');
    if (!r.ok) throw Error();
    data = await r.json();
    renderDay();
  } catch {
    if ($('event-update')) $('event-update').textContent = t('Pembaruan tidak tersedia.', 'Updates unavailable.');
  }
}
new MutationObserver(() => {
  renderDay();
  renderHub();
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
if ($('paths')) renderHub();
await refresh();
if ($('paths')) navigate();
setInterval(refresh, 60000);
