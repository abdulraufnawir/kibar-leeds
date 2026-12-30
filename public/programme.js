export const escapeHTML = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const tasks = {
  setup: ['Persiapan', 'Set up'],
  greet: ['Sambut warga baru', 'Welcome newcomers'],
  serve: ['Bagikan makanan', 'Serve lunch'],
  clear: ['Bereskan lokasi', 'Clear up'],
  photo: ['Dokumentasi dengan izin', 'Photography with permission'],
};
export function eventLabel(event, en) {
  const labels = {
    past: ['Sudah berlangsung', 'Past event'],
    open: ['Pendaftaran dibuka', 'Registration open'],
    closed: ['Pendaftaran ditutup', 'Registration closed'],
    cancelled: ['Acara dibatalkan', 'Event cancelled'],
  };
  return [labels[event.state][+en], event.note].filter(Boolean).join(' · ');
}
export function calendarLink(day) {
  const hour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit' }).format(
    new Date(day + 'T12:00Z'),
  );
  const date = day.replaceAll('-', '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KIBAR Leeds//Events//ID',
    'BEGIN:VEVENT',
    'UID:jumat-' + date + '@kibar-leeds',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART:' + date + 'T' + (25 - Number(hour)) + '0000Z',
    'SUMMARY:Jum’at Berkah · KIBAR Leeds',
    'LOCATION:Woodsley Terrace Park\\, Leeds LS2 9NA',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
}
