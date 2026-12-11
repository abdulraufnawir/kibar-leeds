const el = id => document.getElementById(id);
const form = el('signup');
const endpoint = '/api/events/jumat-berkah/booking';
const storageKey = 'kibar-jumat-berkah-ticket';
const translations = [...document.querySelectorAll('[data-en]')].map(node => [node, node.textContent]);
let english = false;
let ticket;
let booking;
let editing = false;
let loading = true;
const atVenue = new URLSearchParams(location.search).has('checkin');
const t = (id, en) => english ? en : id;
try { english = localStorage.getItem('kibar-language') === 'en'; } catch {}
const privateKey = new URLSearchParams(location.hash.slice(1)).get('ticket');
try { ticket = privateKey || localStorage.getItem(storageKey); } catch { ticket = privateKey; }
if (!ticket || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticket)) ticket = crypto.randomUUID();
try { localStorage.setItem(storageKey, ticket); } catch {}
const ticketURL = new URL(location.pathname, location.origin);
ticketURL.hash = 'ticket=' + ticket;
el('ticket').href = ticketURL.href;

function render() {
  document.documentElement.lang = english ? 'en' : 'id';
  for (const [node, original] of translations) node.textContent = english ? node.dataset.en : original;
  el('lang').textContent = t('EN', 'ID');
  el('lang').setAttribute('aria-label', t('Switch to English', 'Ganti ke Bahasa Indonesia'));
  el('event-photo-lead').alt = t('Foto bersama warga KIBAR Leeds saat Jum’at Berkah', 'KIBAR Leeds community group photo at Jum’at Berkah');
  el('heading').textContent = editing
    ? t('Ubah pendaftaran', 'Edit registration')
    : booking ? t('Tiket saya', 'My ticket')
    : atVenue ? t('Daftar hadir', 'Event check-in') : t('Daftar acara', 'Event registration');
  form.hidden = loading || (!!booking && !editing);
  el('dashboard').hidden = loading || !booking || editing;
  el('save').textContent = editing ? t('Simpan perubahan','Save changes') : atVenue ? t('Catat kehadiran','Check in') : t('Daftar','Register');
  if (!booking) return;
  el('guest-name').textContent = booking.name;
  el('summary').textContent = booking.guests;
  el('status').textContent = booking.present ? t('Kehadiran tercatat','Checked in') : t('Terdaftar','Registered');
  el('check').hidden = Boolean(booking.present);
}

async function sync(method, data) {
  const controls = [...document.querySelectorAll('button')];
  controls.forEach(button => button.disabled = true);
  el('feedback').textContent = '';
  try {
    const response = await fetch(endpoint, {
      method, headers: {Authorization: 'Bearer ' + ticket, 'Content-Type':'application/json'},
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!response.ok) throw new Error();
    booking = await response.json();
    editing = false;
    loading = false;
    if (method === 'DELETE') { form.reset(); el('feedback').textContent = t('Pendaftaran dibatalkan.', 'Registration cancelled.'); }
    render();
    if (method !== 'GET') el('heading').focus();
  } catch {
    el('feedback').textContent = t('Gagal menghubungi server. Muat ulang untuk mencoba lagi.', 'Could not reach the server. Reload to try again.');
  } finally { controls.forEach(button => button.disabled = false); }
}
form.onsubmit = event => {
  event.preventDefault();
  const name = form.elements.name.value.trim();
  if (!name) { form.elements.name.focus(); return; }
  sync('PUT', {name,guests:form.elements.guests.valueAsNumber,present:booking ? Boolean(booking.present) : atVenue});
};
el('edit').onclick = () => {
  editing = true; form.elements.name.value = booking.name; form.elements.guests.value = booking.guests;
  render(); form.elements.name.focus();
};
el('check').onclick = () => sync('PUT',{...booking,present:true});
el('cancel').onclick = () => {
  if (confirm(t('Batalkan pendaftaran Jum’at Berkah?', 'Cancel your Jum’at Berkah registration?'))) sync('DELETE');
};
el('lang').onclick = () => {
  english = !english;
  try { localStorage.setItem('kibar-language', english ? 'en' : 'id'); } catch {}
  render();
};
render();
sync('GET');
if (window.qrcode) {
  const qr = window.qrcode(0,'M');
  qr.addData(new URL(location.pathname + '?checkin=1',location.origin).href);
  qr.make();
  const image = document.createElement('img');
  image.src = qr.createDataURL(5,20); image.alt = 'QR · Jum’at Berkah';
  el('qr').append(image);
}
