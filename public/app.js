const get = id => document.getElementById(id);
const dmUrl = 'https://ig.me/m/kibar.leeds';
const timetableUrl = 'https://leedsgrandmosque.com/prayer-times/';
const places = [
  {
    id: 'grand', type: ['mosque'], city: 'Leeds', name: 'Leeds Grand Mosque',
    address: '9 Woodsley Road, Leeds LS6 1SN', point: [53.807073, -1.567389],
    details: ['Jadwal salat dan Jumu’ah tersedia di situs masjid.', 'Prayer times and Jumu’ah are listed on the mosque website.'],
    url: timetableUrl,
  },
  {
    id: 'green-room', type: ['prayer'], city: 'Leeds', name: 'The Green Room · University of Leeds',
    address: 'Conference Auditorium, University of Leeds LS2 9JT', point: [53.807974, -1.553334],
    details: [
      'Kode akses diperlukan. Ada ruang salat dan wudu terpisah. Cek jadwal kampus sebelum berkunjung.',
      'Access code required. Separate prayer and wudu facilities. Check the university’s opening schedule before visiting.',
    ],
    url: 'https://students.leeds.ac.uk/prayerandcontemplation',
  },
  {
    id: 'bradford', type: ['mosque'], city: 'Bradford', name: 'Bradford Central Mosque',
    address: 'Darfield Street, Bradford BD1 3RU', point: [53.798381, -1.759971],
    details: ['Hubungi masjid untuk informasi kunjungan.', 'Contact the mosque for visiting details.'],
    url: 'https://www.bradfordcentralmosque.org/',
  },
  {
    id: 'york', type: ['mosque'], city: 'York', name: 'York Mosque & Islamic Centre',
    address: 'Bull Lane, York YO10 3EN', point: [53.955908, -1.06297],
    details: ['Jadwal salat tersedia di situs masjid.', 'Prayer times are listed on the mosque website.'],
    url: 'https://www.yorkmosque.com/prayer_times/',
  },
  {
    id: 'derwent', type: ['quiet', 'prayer'], city: 'York', name: 'University of York · Derwent K Block',
    address: 'D/K/014, Campus West, York YO10 5DD', point: [53.948437, -1.053553],
    details: ['Ruang lintas iman. Kode akses diperlukan.', 'Multifaith prayer room. Access code required.'],
    url: 'https://www.york.ac.uk/students/support/circumstances/faith/prayer/',
  },
];

const textTranslations = [...document.querySelectorAll('[data-en]')].map(element => ({
  element, id: element.textContent, en: element.dataset.en,
}));
const labels = {
  mosque: ['Masjid', 'Mosque'],
  prayer: ['Ruang salat', 'Prayer room'],
  quiet: ['Ruang lintas iman', 'Multifaith space'],
  fajr: ['Subuh', 'Fajr'], duhur: ['Zuhur', 'Dhuhr'], asr: ['Asar', 'Asr'],
  maghreb: ['Magrib', 'Maghrib'], ishaa: ['Isya', 'Isha'], shuruq: ['Terbit', 'Sunrise'],
};

let language = 'id';
try { language = localStorage.getItem('kibar-language') === 'en' ? 'en' : 'id'; } catch {}
const choose = (id, en) => language === 'id' ? id : en;
const fromPair = pair => choose(...pair);
let schedule;
let selection = 'all';
let activePlace;
let map;
let markers;
let whatsapp = null;
const messages = new Map();

function create(tag, options = {}) {
  const element = document.createElement(tag);
  if (options.className) element.className = options.className;
  if (options.text) element.textContent = options.text;
  if (options.href) {
    element.href = options.href;
    element.target = '_blank';
    element.rel = 'noopener noreferrer';
  }
  return element;
}

function formatDate(date, options) {
  return new Intl.DateTimeFormat(choose('id-ID', 'en-GB'), { ...options, timeZone: 'Europe/London' })
    .format(new Date(date + 'T12:00:00Z'));
}

function renderPrayerTimes() {
  const times = get('prayer-times');
  const extras = get('prayer-extras');
  const date = get('prayer-date');
  times.replaceChildren();
  extras.replaceChildren();
  date.textContent = '';
  times.setAttribute('aria-busy', String(schedule === undefined));
  if (!schedule) {
    const message = schedule === undefined
      ? choose('Memuat jadwal Leeds Grand Mosque…', 'Loading Leeds Grand Mosque timetable…')
      : choose('Jadwal hari ini belum tersedia di sini.', 'Today’s times are currently unavailable here.');
    const state = create('p', { className: 'state', text: message });
    if (schedule === null) {
      state.append(' ', create('a', {
        className: 'text-link',
        text: choose('Buka jadwal resmi', 'View the official timetable'),
        href: timetableUrl,
      }));
    }
    times.append(state);
    return;
  }
  date.textContent = formatDate(schedule.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    + ' · ' + choose('Waktu Leeds', 'Leeds local time') + ' · ' + choose('Azan & iqamah', 'Adhan & iqamah');
  for (const prayer of schedule.prayers) {
    if (prayer.id === 'shuruq') {
      const sunrise = create('span', { text: fromPair(labels.shuruq) + ' ' });
      sunrise.append(create('b', { text: prayer.adhan }));
      extras.append(sunrise);
      continue;
    }
    const cell = create('div', { className: 'prayer-cell' });
    const time = create('time', { text: prayer.adhan });
    time.dateTime = prayer.adhan;
    time.setAttribute('aria-label', 'Adhan ' + prayer.adhan);
    cell.append(create('strong', { text: fromPair(labels[prayer.id]) }), time,
      create('small', { text: 'Iqamah ' + (prayer.iqama ?? '—') }));
    times.append(cell);
  }
  if (schedule.jumuah) {
    const jumuah = schedule.jumuah;
    const friday = create('span', {
      text: choose('Salat Jumat', 'Jumu’ah') + ' · '
        + formatDate(jumuah.date, { weekday: 'short', day: 'numeric', month: 'short' }) + ' ',
    });
    friday.append(create('b', { text: jumuah.time + (jumuah.second ? ' / ' + jumuah.second : '') }));
    extras.append(friday);
  }
}

async function updatePrayers() {
  try {
    const response = await fetch('/api/prayer-times', { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Prayer timetable unavailable');
    schedule = await response.json();
  } catch {
    schedule = null;
  }
  renderPrayerTimes();
}

function setActive(place) {
  activePlace = place.id;
  for (const card of get('place-list').querySelectorAll('.place-card')) {
    card.classList.toggle('is-active', card.dataset.place === place.id);
  }
  if (map) map.setView(place.point, 13);
}

function placeCard(place) {
  const card = create('article', { className: 'place-card' });
  card.dataset.place = place.id;
  card.classList.toggle('is-active', place.id === activePlace);
  const top = create('div', { className: 'place-top' });
  top.append(create('span', { className: 'place-type', text: fromPair(labels[place.type[0]]) + ' · ' + place.city }));
  const links = create('div', { className: 'place-links' });
  if (map) {
    const show = create('button', { text: choose('Lihat di peta', 'Show on map') });
    show.type = 'button';
    show.addEventListener('click', () => {
      setActive(place);
      if (window.matchMedia('(max-width: 780px)').matches) get('map').scrollIntoView({ block: 'center' });
    });
    links.append(show);
  }
  links.append(create('a', { text: choose('Sumber resmi', 'Official source'), href: place.url }),
    create('a', {
      text: choose('Petunjuk arah', 'Directions'),
      href: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place.name + ' ' + place.address),
    }));
  card.append(top, create('h3', { text: place.name }), create('p', { text: place.address }),
    create('p', { text: fromPair(place.details) }), links);
  return card;
}

function updateDirectory(resetView = false) {
  const query = get('place-search').value.trim().toLocaleLowerCase();
  const visible = places.filter(place =>
    (selection === 'all' || place.type.includes(selection)) &&
    [place.name, place.city, place.address, ...place.details].some(value => value.toLocaleLowerCase().includes(query)));
  const list = get('place-list');
  list.replaceChildren(...visible.map(placeCard));
  if (!visible.length) {
    list.append(create('p', { className: 'state', text: choose('Tidak ada tempat yang cocok.', 'No matching places.') }));
  }
  if (!map) return;
  markers.clearLayers();
  for (const place of visible) {
    const label = create('span', { text: place.type.includes('mosque') ? '◆' : '●' });
    label.className = 'map-marker' + (place.id === activePlace ? ' active' : '');
    const marker = window.L.marker(place.point, {
      title: place.name,
      icon: window.L.divIcon({ html: label, className: '', iconSize: [28, 28], iconAnchor: [14, 14] }),
    });
    const popup = create('div');
    popup.append(create('strong', { text: place.name }), create('br'), create('span', { text: place.address }));
    marker.bindPopup(popup).addTo(markers);
    marker.on('click', () => setActive(place));
  }
  if (resetView && visible.length) {
    map.fitBounds(visible.map(place => place.point), { padding: [35, 35], maxZoom: 12, animate: false });
  }
}

function initialiseMap() {
  if (!window.L) {
    get('map').append(create('p', { className: 'map-message', text: choose('Peta tidak tersedia. Gunakan daftar tempat.', 'Map unavailable. Use the list of locations.') }));
    return;
  }
  const leaflet = window.L;
  map = leaflet.map('map', { scrollWheelZoom: false }).setView([53.866, -1.43], 9);
  const tiles = leaflet.tileLayer('https://basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    maxZoom: 19,
  });
  const tileStatus = create('p', { className: 'map-status' });
  tileStatus.id = 'map-status';
  tileStatus.hidden = true;
  get('map').append(tileStatus);
  tiles.on('tileerror', () => { tileStatus.hidden = false; });
  tiles.on('tileload', () => { tileStatus.hidden = true; });
  tiles.addTo(map);
  markers = leaflet.layerGroup().addTo(map);
}

function showMessage(panel, message, allowWhatsApp) {
  messages.set(panel.id, { message, allowWhatsApp });
  const description = create('p', { text: allowWhatsApp && whatsapp
    ? choose('Periksa pesanmu lalu buka WhatsApp untuk mengirimnya ke admin.', 'Review your message, then open WhatsApp to send it to the admins.')
    : choose('Salin pesan ini lalu tempel di DM Instagram KIBAR Leeds.', 'Copy this message and paste it into a DM to KIBAR Leeds.') });
  const box = create('textarea', { className: 'message-box' });
  box.readOnly = true;
  box.rows = 4;
  box.value = message;
  box.setAttribute('aria-label', choose('Draf pesan', 'Message draft'));
  const actions = create('div', { className: 'button-row' });
  const copy = create('button', { className: 'button button-outline', text: choose('Salin pesan', 'Copy message') });
  copy.type = 'button';
  const status = create('p');
  status.setAttribute('role', 'status');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(message);
      status.textContent = choose('Pesan disalin.', 'Message copied.');
    } catch {
      box.focus();
      box.select();
      status.textContent = choose('Pesan sudah dipilih. Gunakan perintah salin perangkatmu.', 'Message selected. Use your device’s copy command.');
    }
  });
  const open = allowWhatsApp && whatsapp
    ? create('a', { className: 'button button-green', text: 'WhatsApp', href: 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent(message) })
    : create('a', { className: 'button button-green', text: 'Instagram DM', href: dmUrl });
  actions.append(copy, open);
  panel.replaceChildren(description, box, actions, status);
  panel.hidden = false;
  box.focus();
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.title = choose('KIBAR Leeds — Di Leeds, kita tetap dekat', 'KIBAR Leeds — Here in Leeds, we stay close');
  for (const item of textTranslations) item.element.textContent = item[language];
  get('place-search').placeholder = choose('Cari tempat atau kota', get('place-search').dataset.placeholderEn);
  get('language').textContent = choose('EN', 'ID');
  get('language').lang = choose('en', 'id');
  get('language').setAttribute('aria-label', choose('Switch to English', 'Ganti ke Bahasa Indonesia'));
  get('navigation').setAttribute('aria-label', choose('Navigasi utama', 'Main navigation'));
  get('map').setAttribute('aria-label', choose('Peta tempat salat', 'Map of prayer spaces'));
  const mapStatus = get('map-status');
  if (mapStatus) mapStatus.textContent = choose(
    'Peta dasar belum tersedia. Petunjuk arah ada di daftar.',
    'The basemap is unavailable. Directions are in the list.',
  );
  get('close-suggestion').setAttribute('aria-label', choose('Tutup', 'Close'));
  renderPrayerTimes();
  updateDirectory();
  for (const [id, { message, allowWhatsApp }] of messages) {
    if (!get(id).closest('dialog') || get(id).closest('dialog').open) showMessage(get(id), message, allowWhatsApp);
  }
}

get('language').addEventListener('click', () => {
  language = choose('en', 'id');
  try { localStorage.setItem('kibar-language', language); } catch {}
  applyLanguage();
});

const menu = get('menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  get('navigation').classList.toggle('is-open', open);
}
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
get('navigation').addEventListener('click', event => {
  if (event.target.closest('a')) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});

get('place-search').addEventListener('input', () => {
  activePlace = null;
  updateDirectory(true);
});
get('filters').addEventListener('click', event => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  selection = button.dataset.filter;
  activePlace = null;
  for (const filter of get('filters').querySelectorAll('button')) {
    filter.setAttribute('aria-pressed', String(filter === button));
  }
  updateDirectory(true);
});

const suggestion = get('suggestion');
get('open-suggestion').addEventListener('click', () => suggestion.showModal());
get('close-suggestion').addEventListener('click', () => suggestion.close());
get('suggestion-form').addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const message = 'Assalamu’alaikum KIBAR Leeds! Saya ingin mengusulkan tempat salat.\n\n'
    + 'Nama tempat: ' + data.get('venue').trim() + '\n'
    + 'Lokasi: ' + data.get('location').trim() + '\n'
    + 'Info akses / tautan: ' + (data.get('details').trim() || '—');
  showMessage(get('suggestion-result'), message, false);
});

const joinForm = get('join-form');
joinForm.elements.phone.addEventListener('input', () => joinForm.elements.phone.setCustomValidity(''));
joinForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(joinForm);
  const number = data.get('phone').replace(/[\s().-]/g, '');
  if (!/^\+[1-9]\d{6,14}$/.test(number)) {
    joinForm.elements.phone.setCustomValidity(choose(
      'Masukkan nomor WhatsApp dengan kode negara, misalnya +44 7700 900000.',
      'Enter your WhatsApp number with its country code, for example +44 7700 900000.',
    ));
    joinForm.elements.phone.reportValidity();
    return;
  }
  const message = 'Assalamu’alaikum KIBAR Leeds! Saya ingin bergabung dengan grup WhatsApp.\n\n'
    + 'Nama: ' + data.get('name').trim() + '\n'
    + 'Nomor WhatsApp: ' + number
    + (data.get('intro').trim() ? '\nPerkenalan: ' + data.get('intro').trim() : '');
  showMessage(get('join-result'), message, true);
});

initialiseMap();
applyLanguage();
updateDirectory(true);

const main = get('main');
const motion = window.ScrollCraft?.mount(main);
if (motion && 'ResizeObserver' in window) {
  const motionLayout = new ResizeObserver(() => motion.layout());
  for (const section of main.children) motionLayout.observe(section);
}

updatePrayers();
setInterval(updatePrayers, 300_000);
fetch('/api/contact').then(response => response.json()).then(config => {
  whatsapp = config.whatsapp;
  const pending = messages.get('join-result');
  if (whatsapp && pending) showMessage(get('join-result'), pending.message, true);
}).catch(() => {});
