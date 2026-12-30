import './navigation.js';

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
      'Perlu kode akses. Ruang salat dan wudu terpisah, akses disabilitas.',
      'Code required. Separate prayer and wudu facilities with disabled access.',
    ],
    url: 'https://students.leeds.ac.uk/prayerandcontemplation',
  },
  {
    id: 'bradford', type: ['mosque'], city: 'Bradford', name: 'Bradford Central Mosque',
    address: '9 Darfield Street, Bradford BD1 3RU', point: [53.798381, -1.759971],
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
const mapNotice = () => choose(
  'Peta dasar belum tersedia. Petunjuk arah ada di daftar.',
  'The basemap is unavailable. Directions are in the list.',
);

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

const leedsDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit',
});
const leedsTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit',
});

function highlightPrayer() {
  const now = new Date();
  const summary = get('next-prayer-summary');
  if (summary) summary.textContent = 'Leeds Grand Mosque';
  if (!schedule) return;
  if (schedule.date !== leedsDay.format(now)) {
    schedule = undefined;
    renderPrayerTimes();
    updatePrayers();
    return;
  }
  const next = schedule.prayers.find(p => p.id !== 'shuruq' && p.adhan > leedsTime.format(now));
  if (summary && next) summary.textContent = fromPair(labels[next.id]) + ' · ' + next.adhan;
  if (!get('prayer-times')) return;
  for (const cell of get('prayer-times').children) {
    const current = cell.dataset.id === next?.id;
    cell.classList.toggle('upcoming', current);
    cell.querySelector('.sr-only').textContent = current ? choose('Berikutnya', 'Next prayer') : '';
  }
}

function renderPrayerTimes() {
  if (!get('prayer-times')) return highlightPrayer();
  const times = get('prayer-times');
  const extras = get('prayer-extras');
  const toggle = get('prayer-toggle');
  times.replaceChildren();
  extras.replaceChildren();
  get('prayer-date').textContent = formatDate(leedsDay.format(new Date()), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
  toggle.hidden = !schedule;
  toggle.title = choose('Waktu iqamah dan Salat Jumat', 'Iqamah and Friday prayers');
  toggle.setAttribute('aria-label', toggle.title);
  times.setAttribute('aria-busy', String(schedule === undefined));
  if (!schedule) {
    extras.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    const state = create('p', { className: 'state', text: schedule === undefined
      ? choose('Memuat jadwal salat…', 'Loading prayer times…')
      : choose('Jadwal hari ini belum tersedia.', 'Today’s times are unavailable.') });
    if (schedule === null) {
      const retry = create('button', { text: choose('Coba lagi', 'Retry') });
      retry.onclick = () => { schedule = undefined; renderPrayerTimes(); updatePrayers(); };
      state.append(' ', retry, ' · ', create('a', {
        text: choose('Jadwal resmi', 'Official timetable'), href: timetableUrl,
      }));
    }
    times.append(state);
    return;
  }
  const details = create('div', { className: 'iqamah' });
  details.append(create('strong', { text: 'Iqamah' }));
  for (const prayer of schedule.prayers) {
    const name = fromPair(labels[prayer.id]);
    const cell = create('div', { className: 'prayer-cell' });
    cell.dataset.id = prayer.id;
    const time = create('time', { text: prayer.adhan });
    time.dateTime = prayer.adhan;
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(icon.namespaceURI, 'use');
    use.setAttribute('href', '/media/icons.svg#' + prayer.id);
    icon.append(use);
    cell.append(icon, create('span', { className: 'sr-only' }), create('span', { text: name }), time);
    times.append(cell);
    if (prayer.id !== 'shuruq') {
      details.append(create('span', { text: name + ' ' + (prayer.iqama ?? '—') }));
    }
  }
  extras.append(details);
  const friday = schedule.jumuah;
  if (friday) {
    extras.append(create('p', { text: choose('Salat Jumat', 'Jumu’ah') + ' · '
      + formatDate(friday.date, { day: 'numeric', month: 'short' }) + ' · '
      + friday.time + (friday.second ? ' / ' + friday.second : '') }));
  }
  extras.append(create('p', { text: choose('Semua waktu mengikuti waktu lokal Leeds.', 'All times are local to Leeds.') }));
  highlightPrayer();
}

if (get('prayer-toggle')) {
  get('prayer-toggle').onclick = event => {
    const extras = get('prayer-extras');
    extras.hidden = !extras.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!extras.hidden));
  };
}

async function updatePrayers() {
  try {
    const response = await fetch('/api/prayer-times', { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error('Prayer timetable unavailable');
    const result = await response.json();
    schedule = result.date === leedsDay.format(new Date()) ? result : null;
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
  if (map) {
    map.setView(place.point, 15, { animate: false });
    markers.eachLayer(marker => {
      const match = marker.options.title === place.name;
      marker.getElement()?.firstChild.classList.toggle('active', match);
      if (match) marker.openPopup();
    });
  }
}

function directions(place) {
  return create('a', {
    text: choose('Petunjuk arah', 'Directions'),
    href: 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place.name + ' ' + place.address),
  });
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
    directions(place));
  card.append(top, create('h3', { text: place.name }), create('p', { text: place.address }),
    create('p', { text: fromPair(place.details) }), links);
  if (place.id==='green-room' && leedsDay.format(new Date())>='2026-12-24' && leedsDay.format(new Date())<'2027-01-05')
    card.append(create('strong',{text:choose('Tutup hingga 4 Januari 2027.','Closed through 4 January 2027.')}));
  card.append(create('small',{text:choose('Sumber diperiksa 24 Des 2026 · ','Source checked 24 Dec 2026 · ')}));
  const fix=document.createElement('a');
  fix.href='/layanan.html#correction';fix.className='text-link';
  fix.textContent=choose('Laporkan perubahan','Report a change');
  fix.onclick=()=>sessionStorage.setItem('fixPlace',place.name);
  card.append(fix);
  return card;
}

let here;
const nearby=document.createElement('button');
nearby.className='text-link'; nearby.type='button';
get('filters')?.after(nearby);
nearby.onclick=()=>{
  if(here){here=null;updateDirectory(true);return}
  const error=()=>nearby.textContent=choose('Lokasi tidak tersedia · coba lagi','Location unavailable · retry');
  if(!navigator.geolocation)return error();
  navigator.geolocation.getCurrentPosition(({coords})=>{
    here=coords;updateDirectory(true);
  },error,{timeout:9000});
};
function distance(place){
  const [lat,lng]=place.point;
  return Math.hypot(lat-here.latitude,(lng-here.longitude)*Math.cos(lat*Math.PI/180))*111;
}
function updateDirectory(resetView = false) {
  nearby.textContent=here?choose('Hapus lokasi','Clear location'):choose('Urutkan dari lokasi saya','Sort by my location');
  const query = get('place-search').value.toLocaleLowerCase().trim().split(/\s+/);
  const visible = places.filter(place =>
    (selection === 'all' || place.type.includes(selection)) &&
    query.every(term => [place.name, place.city, place.address, ...place.type.flatMap(type => labels[type])]
      .some(value => value.toLocaleLowerCase().includes(term))));
  const list = get('place-list');
  if(here) visible.sort((a,b)=>distance(a)-distance(b));
  list.replaceChildren(...visible.map(place=>{
    const card=placeCard(place);
    if(here)card.prepend(create('strong',{text:'≈ '+distance(place).toFixed(1)+' km'}));
    return card;
  }));
  if (resetView) list.scrollTop = 0;
  if (!visible.length) {
    list.append(create('p', { className: 'state', text: choose('Tidak ada tempat yang cocok.', 'No matching places.') }));
  }
  if (!map) return;
  if (resetView && visible.length) {
    map.fitBounds(visible.map(place => place.point), { padding: [40, 40], maxZoom: 14, animate: false });
  }
  drawMarkers(visible);
}

let mappedPlaces = [];
function drawMarkers(visible) {
  mappedPlaces = visible;
  markers.clearLayers();
  const groups = [];
  for (const place of visible) {
    const point = map.project(place.point);
    const group = groups.find(items => map.project(items[0].point).distanceTo(point) < 38);
    if (group) group.push(place);
    else groups.push([place]);
  }
  const labelledCities = new Set();
  for (const group of groups) {
    const place = group[0];
    if (group.length > 1) {
      const bounds = window.L.latLngBounds(group.map(item => item.point));
      const count = create('span', { className: 'map-marker cluster', text: String(group.length) });
      const marker = window.L.marker(bounds.getCenter(), {
        title: group.map(item => item.name).join(' · '),
        icon: window.L.divIcon({ html: count, className: '', iconSize: [36, 36], iconAnchor: [18, 18] }),
      });
      marker.on('click', () => map.fitBounds(bounds, { padding: [55, 55], maxZoom: 15, animate: false }));
      marker.addTo(markers);
      continue;
    }
    const label = create('span', { text: place.type.includes('mosque') ? '◆' : '●' });
    label.className = 'map-marker' + (place.id === activePlace ? ' active' : '');
    const city = create('span', { className: 'marker-label', text: place.city });
    if (!labelledCities.has(place.city)) label.append(city);
    labelledCities.add(place.city);
    const marker = window.L.marker(place.point, {
      title: place.name,
      icon: window.L.divIcon({ html: label, className: '', iconSize: [28, 28], iconAnchor: [14, 14] }),
    });
    const popup = create('div');
    popup.append(create('strong', { text: place.name }), create('br'), create('span', { text: place.address }),
      create('br'), directions(place));
    marker.bindPopup(popup).addTo(markers);
    marker.on('click', () => {
      setActive(place);
      const card = list.querySelector('.is-active');
      list.scrollTop = card.offsetTop - list.offsetTop;
    });
  }
}

function initialiseMap() {
  if (!window.L) {
    get('map').append(create('p', { className: 'map-message', text: choose('Peta tidak tersedia. Gunakan daftar tempat.', 'Map unavailable. Use the list of locations.') }));
    return;
  }
  const leaflet = window.L;
  map = leaflet.map('map', {
    scrollWheelZoom: false, minZoom: 8, maxZoom: 18,
    maxBounds: [[53.25, -2.7], [54.6, 0.4]], maxBoundsViscosity: 1,
  });
  const tiles = leaflet.tileLayer('/api/map/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 18,
  });
  const tileStatus = create('p', { className: 'map-status', text: mapNotice() });
  tileStatus.id = 'map-status';
  tileStatus.hidden = true;
  get('map').append(tileStatus);
  tiles.on('load', () => {
    const available = !!get('map').querySelector('.leaflet-tile-loaded');
    tileStatus.hidden = available;
    get('map').classList.toggle('map-offline', !available);
  });
  tiles.addTo(map);
  markers = leaflet.layerGroup().addTo(map);
  map.on('zoomend', () => drawMarkers(mappedPlaces));
  const overview = leaflet.control({ position: 'topright' });
  overview.onAdd = () => {
    const button = create('button', { className: 'map-overview' });
    button.id = 'map-overview';
    button.type = 'button';
    button.textContent = choose('Lihat semua', 'Show all');
    leaflet.DomEvent.disableClickPropagation(button);
    button.onclick = () => {
      get('place-search').value = '';
      get('filters').querySelector('[data-filter="all"]').click();
    };
    return button;
  };
  overview.addTo(map);
}

function showMessage(panel, message, allowWhatsApp, focus = true) {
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
  if (focus) box.focus();
}

const rosters = [...document.querySelectorAll('#struktur details')];
const toggleRosters = get('toggle-rosters');
function updateRosterButton() {
  toggleRosters.textContent = rosters.every(team => team.open)
    ? choose('Sembunyikan semua anggota', 'Hide all members')
    : choose('Lihat semua anggota', 'Show all members');
}
if (toggleRosters) {
  toggleRosters.hidden = false;
  toggleRosters.onclick = () => {
    const expand = !rosters.every(team => team.open);
    for (const team of rosters) team.open = expand;
  };
  for (const team of rosters) team.addEventListener('toggle', updateRosterButton);
}

function applyLanguage() {
  if (toggleRosters) updateRosterButton();
  document.documentElement.lang = language;
  for (const item of textTranslations) item.element.textContent =
    item.element.dataset.booked === 'true' ? choose('Tiket saya', 'My ticket') : item[language];
  if (get('place-search')) get('place-search').placeholder = choose('Cari tempat atau kota', get('place-search').dataset.placeholderEn);
  get('locale').textContent = language.toUpperCase();
  get('language').setAttribute('aria-label', choose('Bahasa', 'Language'));
  get('previous')?.setAttribute('aria-label', choose('Sebelumnya', 'Previous slide'));
  get('next')?.setAttribute('aria-label', choose('Berikutnya', 'Next slide'));
  for (const option of get('languages').children) option.setAttribute('aria-pressed', String(option.dataset.lang === language));
  get('navigation').setAttribute('aria-label', choose('Navigasi utama', 'Main navigation'));
  get('map')?.setAttribute('aria-label', choose('Peta tempat salat', 'Map of prayer spaces'));
  if (get('map-overview')) get('map-overview').textContent = choose('Lihat semua', 'Show all');
  const mapStatus = get('map-status');
  if (mapStatus) mapStatus.textContent = mapNotice();
  get('close-suggestion')?.setAttribute('aria-label', choose('Tutup', 'Close'));
  renderPrayerTimes();
  if (get('place-list')) updateDirectory();
  for (const [id, { message, allowWhatsApp }] of messages) {
    if (!get(id).closest('dialog') || get(id).closest('dialog').open) showMessage(get(id), message, allowWhatsApp, false);
  }
}

const dropdowns = [...document.querySelectorAll('.dropdown > button')];
const menu = get('menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  get('navigation').classList.toggle('is-open', open);
}
function setDropdown(active) {
  for (const button of dropdowns) {
    get(button.getAttribute('aria-controls')).hidden = button !== active;
    button.setAttribute('aria-expanded', String(button === active));
  }
}
for (const button of dropdowns) {
  button.onclick = () => setDropdown(button.getAttribute('aria-expanded') === 'true' ? null : button);
}
get('languages').onclick = event => {
  const selected = event.target.closest('[data-lang]');
  if (!selected) return;
  language = selected.dataset.lang;
  try { localStorage.setItem('kibar-language', language); } catch {}
  applyLanguage();
  setDropdown(null);
  get('language').focus();
};
menu.onclick = () => {
  const open = menu.getAttribute('aria-expanded') !== 'true';
  toggleMenu(open);
  if (open) get('navigation').querySelector('a').focus({ preventScroll: true });
};
function dismiss(event) {
  if (!event.target.closest('.dropdown') || (event.type === 'click' && event.target.closest('a'))) setDropdown(null);
  if (!event.target.closest('#navigation, #menu') || (event.type === 'click' && event.target.closest('a'))) toggleMenu(false);
}
document.addEventListener('click', dismiss);
document.addEventListener('focusin', dismiss);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = dropdowns.find(button => button.getAttribute('aria-expanded') === 'true');
  if (open) { setDropdown(null); open.focus(); }
  else if (menu.getAttribute('aria-expanded') === 'true') { toggleMenu(false); menu.focus(); }
});

const hero = document.querySelector('.hero');
if (hero) {
  const stories = [...hero.querySelectorAll('.story')];
  const pictures = [...hero.querySelectorAll('.scenery img')];
  let scene = 0;
  function changeScene(step) {
    scene = (scene + step + stories.length) % stories.length;
    stories.forEach((story, i) => {
      story.inert = i !== scene;
      pictures[i].classList.toggle('current', i === scene);
    });
    get('scene-count').textContent = '0' + (scene + 1);
    hero.style.setProperty('--slide', scene);
  }
  get('previous').onclick = () => changeScene(-1);
  get('next').onclick = () => changeScene(1);
  let start;
  hero.addEventListener('touchstart', event => { start = event.touches[0]; }, { passive: true });
  hero.addEventListener('touchend', event => {
    const end = event.changedTouches[0];
    const distance = end.clientX - start.clientX;
    if (Math.abs(distance) > Math.max(60, 2 * Math.abs(end.clientY - start.clientY))) {
      changeScene(distance > 0 ? -1 : 1);
    }
  });
}

async function checkRegistration() {
  try {
    const {event}=await (await fetch('/api/community')).json();
    const ticket = localStorage.getItem('kibar-jumat-berkah-ticket'+(event.day==='2026-12-18'?'':'-'+event.day));
    if (!ticket) return;
    const response = await fetch('/api/events/jumat-berkah/booking', {
      headers: { Authorization: 'Bearer ' + ticket },
    });
    if (response.ok) {
      const booked = Boolean(await response.json());
      for (const item of textTranslations.filter(item => item.element.hasAttribute('data-ticket'))) {
        item.element.textContent = booked ? choose('Tiket saya', 'My ticket') : item[language];
        item.element.dataset.booked = String(booked);
      }
    }
  } catch { /* The event page also looks up the ticket when opened. */ }
}
if (document.querySelector('[data-ticket]')) window.addEventListener('pageshow', checkRegistration);

if (get('place-search')) {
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
}

for (const name of ['join', 'suggestion']) {
  get(name + '-form')?.addEventListener('input', () => {
    const result = get(name + '-result');
    result.hidden = true;
    result.replaceChildren();
    messages.delete(result.id);
  });
}
const joinForm = get('join-form');
if (joinForm) {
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
}

applyLanguage();
if (get('map')) {
  const mapObserver = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) {
      mapObserver.disconnect();
      initialiseMap();
      updateDirectory(true);

    }
  }, { rootMargin: '600px' });
  mapObserver.observe(get('map'));
}

const main = get('main');
const motion = window.ScrollCraft?.mount(main);
if (motion && 'ResizeObserver' in window) {
  const motionLayout = new ResizeObserver(() => motion.layout());
  for (const section of main.children) motionLayout.observe(section);
}

if (get('prayer-times') || get('next-prayer-summary')) {
  updatePrayers();
  setInterval(updatePrayers, 300_000);
  setInterval(highlightPrayer, 30_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) highlightPrayer();
  });
}
if (joinForm) {
  fetch('/api/contact').then(response => response.json()).then(config => {
    whatsapp = config.whatsapp;
    const pending = messages.get('join-result');
    if (whatsapp && pending) showMessage(get('join-result'), pending.message, true, false);
  }).catch(() => {});
}
