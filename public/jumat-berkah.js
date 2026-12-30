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
import {eventLabel,calendarLink} from './programme.js';
let info;

const t = (id, en) => english ? en : id;
try { english = localStorage.getItem('kibar-language') === 'en'; } catch {}
function selectTicket(day){
  const params=new URLSearchParams(location.hash.slice(1));
  const legacy=day==='2026-12-18';
  const key=legacy?storageKey:storageKey+'-'+day;
  let supplied=params.get('day')===day||(!params.has('day')&&legacy)?params.get('ticket'):null;
  try{ticket=supplied||localStorage.getItem(key)}catch{ticket=supplied}
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticket)) ticket=crypto.randomUUID();
  try{localStorage.setItem(key,ticket)}catch{}
  ticketURL.hash='day='+day+'&ticket='+ticket;
  el('ticket').href=ticketURL.href;
}
const ticketURL=new URL(location.pathname,location.origin);
function render() {
  document.documentElement.lang = english ? 'en' : 'id';
  for (const [node, original] of translations) node.textContent = english ? node.dataset.en : original;
  el('lang').textContent = t('EN', 'ID');
  el('lang').setAttribute('aria-label', t('Switch to English', 'Ganti ke Bahasa Indonesia'));
  el('event-photo-lead').alt = t('Foto bersama warga KIBAR Leeds saat Jum’at Berkah', 'KIBAR Leeds community group photo at Jum’at Berkah');
  el('heading').textContent = editing
    ? t('Ubah pendaftaran', 'Edit registration')
    : booking ? t('Tiket saya', 'My ticket')
    : t('Daftar acara', 'Event registration');
  form.hidden = loading || (!!booking && !editing);
  el('dashboard').hidden = loading || !booking || editing;
  el('save').textContent = editing ? t('Simpan perubahan','Save changes') : t('Daftar','Register');
  el('discard').hidden = !editing;
  el('loading').hidden = !loading;
  el('less').setAttribute('aria-label', t('Kurangi peserta','Decrease group size'));
  el('more').setAttribute('aria-label', t('Tambah peserta','Increase group size'));
  if(info){
    const event=info.event;
    el('notice').textContent=eventLabel(event,english);
    const date=document.querySelector('.event-date time');
    date.dateTime=event.day+'T13:00';
    date.querySelector('span').textContent=new Date(event.day+'T12:00Z').toLocaleDateString(english?'en-GB':'id-ID',{dateStyle:'full',timeZone:'Europe/London'})+' · 13:00';
    el('calendar').hidden=event.state!=='open';
    el('calendar').href=calendarLink(event.day);
    el('calendar').download='KIBAR.ics';
    if(info.join){el('pass-join').href=info.join;el('pass-join').hidden=false}
    if(event.state!=='open' && !booking){
      form.hidden=true;
      el('heading').textContent=t('Pendaftaran ditutup','Registration closed');
    }
  }
  if (!booking) return;
  el('check').hidden=!!booking.present || ['past','cancelled'].includes(info.event.state);
  el('arrival-code').textContent=booking.code;
  if(window.qrcode && !el('check').hidden){
    const qr=window.qrcode(0,'M');
    qr.addData(location.origin+'/insights.html#arrival='+booking.code);
    qr.make();
    const image=new Image();
    image.src=qr.createDataURL(4,16);image.alt='QR · '+booking.code;
    el('arrival-code').append(image);
  }
  el('edit').hidden=!!booking.present || info.event.state!=='open';
  el('cancel').hidden=!!booking.present || info.event.state==='past';
  el('guest-name').textContent = booking.name;
  el('summary').textContent = booking.guests;
  el('status').textContent = booking.present ? t('Kehadiran tercatat','Checked in') : t('Terdaftar','Registered');
  if(info.event.state==='cancelled')el('status').textContent=t('Acara dibatalkan','Event cancelled');
}

async function sync(method, data) {
  const controls = [...document.querySelectorAll('button')];
  controls.forEach(button => button.disabled = true);
  el('feedback').textContent = '';
  el('retry').hidden = true;
  el('loading').hidden = !loading;
  try {
    if(method==='GET'){
      const meta=await fetch('/api/community');
      if(!meta.ok)throw Error();
      info=await meta.json();
      selectTicket(info.event.day);
    }
    const response = await fetch(endpoint, {
      method, signal: AbortSignal.timeout(12000), headers: {Authorization: 'Bearer ' + ticket, 'Content-Type':'application/json'},
      body: method==="GET" ? undefined : JSON.stringify({...data,day:info.event.day}),
    });
    if(response.status===409){
      editing=false;
      await sync('GET');
      el('feedback').textContent=t('Status berubah. Periksa kembali tiket.','Status changed. Please review your ticket.');
      return;
    }
    if (!response.ok) throw new Error();
    booking = await response.json();
    editing = false;
    loading = false;
    if (method === 'DELETE') { form.reset(); el('feedback').textContent = t('Pendaftaran dibatalkan.', 'Registration cancelled.'); }
    render();
    if (method !== 'GET') el('heading').focus();
  } catch {
    el('loading').hidden = true;
    el('retry').hidden = !loading;
    el('feedback').textContent = t('Gagal menghubungi server. Silakan coba lagi.', 'Could not reach the server. Please try again.');
  } finally { controls.forEach(button => button.disabled = false); }
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && !loading && booking && !editing)sync('GET');
});
el('retry').onclick = () => sync('GET');
el('less').onclick = () => el('guests').stepDown();
el('more').onclick = () => el('guests').stepUp();
el('discard').onclick = () => {
  editing = false;
  render();
  el('heading').focus();
};
el('copy-ticket').onclick = async () => {
  try {
    await navigator.clipboard.writeText(ticketURL.href);
    el('feedback').textContent = t('Tautan pribadi disalin.', 'Private link copied.');
  } catch {
    el('feedback').textContent = t('Tekan lama atau klik kanan tautan pribadi untuk menyalinnya.', 'Long press or right-click the private link to copy it.');
  }
};
form.onsubmit = event => {
  event.preventDefault();
  const name = form.elements.name.value.trim();
  if (!name) { form.elements.name.focus(); return; }
  sync('PUT', {name,guests:form.elements.guests.valueAsNumber,welcome:form.elements.welcome.checked});
};
el('edit').onclick = () => {
  editing = true; form.elements.welcome.checked=!!booking.welcome; form.elements.name.value = booking.name; form.elements.guests.value = booking.guests;
  render(); form.elements.name.focus();
};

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
