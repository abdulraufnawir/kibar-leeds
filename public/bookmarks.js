// Preserve URLs shared before the site was divided into pages.
function followBookmark() {
  const anchor = location.hash.slice(1);
  const groups = {
    kegiatan: ['program', 'program-rutin'],
    ibadah: ['jadwal', 'tempat'],
    tentang: ['komunitas', 'struktur'],
    gabung: ['gabung'],
    layanan: ['layanan', 'welcome', 'family', 'food', 'buddy', 'care', 'give', 'learn', 'volunteer', 'reports', 'correction'],
  };
  for (const [page, ids] of Object.entries(groups)) {
    if (ids.includes(anchor)) {
      location.replace('/' + page + '.html' + location.search + location.hash);
      break;
    }
  }
}
followBookmark();
window.addEventListener('hashchange', followBookmark);
