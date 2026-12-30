const pages = [
  ['/', 'Beranda', 'Home'],
  ['/kegiatan.html', 'Kegiatan', 'Activities'],
  ['/ibadah.html', 'Ibadah', 'Prayer'],
  ['/layanan.html', 'Layanan', 'Services'],
  ['/tentang.html', 'Tentang Kami', 'About us'],
];
const path = location.pathname === '/index.html' ? '/' : location.pathname;
const links = pages.map(([url, id, en]) =>
  `<a href="${url}" data-en="${en}"${path === url ? ' aria-current="page"' : ''}>${id}</a>`
).join('');

document.querySelector('main').insertAdjacentHTML('beforebegin', `
  <header class="masthead">
    <div class="container masthead-inner">
      <a class="brand" href="/" aria-label="KIBAR Leeds">
        <img src="/media/kibar.svg" width="45" height="45" alt="">
        <span>KIBAR <b>Leeds</b></span>
      </a>
      <nav id="navigation" aria-label="Navigasi utama">
        ${links}
        <a class="mobile-join" href="/gabung.html" data-en="Join KIBAR">Gabung KIBAR</a>
      </nav>
      <div class="nav-actions">
        <div class="dropdown">
          <button id="language" class="language" type="button" aria-expanded="false" aria-controls="languages" aria-label="Bahasa"><svg class="icon i-globe" aria-hidden="true"><use href="/media/icons.svg#globe"/></svg><span id="locale">ID</span><svg class="icon i-chevron" aria-hidden="true"><use href="/media/icons.svg#chevron"/></svg></button>
          <div class="drop-list" id="languages" hidden>
            <button type="button" lang="id" data-lang="id">Indonesia</button>
            <button type="button" lang="en" data-lang="en">English</button>
          </div>
        </div>
        <a class="button button-green join-nav" href="/gabung.html"><span data-en="Join KIBAR">Gabung KIBAR</span><svg class="icon i-forward" aria-hidden="true"><use href="/media/icons.svg#forward"/></svg></a>
        <button class="menu-toggle" id="menu" type="button" aria-label="Menu" aria-expanded="false" aria-controls="navigation"><span></span><span></span></button>
      </div>
    </div>
  </header>
`);
document.querySelector('main').insertAdjacentHTML('afterend', `
  <footer class="footer">
    <div class="container footer-inner">
      <div><a class="brand" href="/" aria-label="KIBAR Leeds">
        <img src="/media/kibar.svg" width="45" height="45" alt="">
        <span>KIBAR <b>Leeds</b></span>
      </a>
        <p>Leeds, West Yorkshire</p>
      </div>
      <div class="footer-links">
        <div><a href="/tentang.html" data-en="About us">Tentang Kami</a><a href="/tentang.html#struktur" data-en="Committee">Pengurus</a><a href="/gabung.html" data-en="Join KIBAR">Gabung KIBAR</a></div>
        <div><a href="/kegiatan.html" data-en="Activities">Kegiatan</a><a href="/ibadah.html" data-en="Prayer">Ibadah</a><a href="/layanan.html" data-en="Services">Layanan</a></div>
        <div><a href="https://www.instagram.com/kibar.leeds/" target="_blank" rel="noopener">Instagram <svg class="icon i-out" aria-hidden="true"><use href="/media/icons.svg#out"/></svg></a>
          <a href="/insights.html">KIBAR Insights <svg class="icon i-forward" aria-hidden="true"><use href="/media/icons.svg#forward"/></svg></a></div>
      </div>
    </div>
  </footer>`);
if (path === '/gabung.html') {
  for (const item of document.querySelectorAll('.masthead a[href="/gabung.html"]')) {
    item.setAttribute('aria-current', 'page');
  }
}
