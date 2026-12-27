import { loadAll } from './store.js';
import { escapeHtml } from './utils.js';
import { icon, topbarSub, emptyState } from './ui.js';
import * as beranda from './views/beranda.js';
import * as produk from './views/produk.js';
import * as formProduk from './views/form-produk.js';
import * as restok from './views/restok.js';
import * as restokSukses from './views/restok-sukses.js';
import * as jual from './views/jual.js';
import * as jualBayar from './views/jual-bayar.js';
import * as suksesJual from './views/sukses-jual.js';
import * as pelanggan from './views/pelanggan.js';
import * as formPelanggan from './views/form-pelanggan.js';
import * as detailPelanggan from './views/detail-pelanggan.js';
import * as bayarBon from './views/bayar-bon.js';
import * as laporan from './views/laporan.js';
import * as arusKas from './views/arus-kas.js';
import * as detailTransaksi from './views/detail-transaksi.js';
import * as pengaturan from './views/pengaturan.js';

const ROUTES = [
  { re: /^\/beranda$/, view: beranda },
  { re: /^\/produk$/, view: produk },
  { re: /^\/produk\/baru$/, view: formProduk },
  { re: /^\/produk\/edit\/([^/]+)$/, view: formProduk, keys: ['id'] },
  { re: /^\/restok$/, view: restok },
  { re: /^\/restok\/sukses\/([^/]+)$/, view: restokSukses, keys: ['id'] },
  { re: /^\/jual$/, view: jual },
  { re: /^\/jual\/bayar$/, view: jualBayar },
  { re: /^\/jual\/sukses\/([^/]+)$/, view: suksesJual, keys: ['id'] },
  { re: /^\/pelanggan$/, view: pelanggan },
  { re: /^\/pelanggan\/baru$/, view: formPelanggan },
  { re: /^\/pelanggan\/edit\/([^/]+)$/, view: formPelanggan, keys: ['id'] },
  { re: /^\/pelanggan\/([^/]+)\/bayar-bon$/, view: bayarBon, keys: ['id'] },
  { re: /^\/pelanggan\/([^/]+)$/, view: detailPelanggan, keys: ['id'] },
  { re: /^\/laporan$/, view: laporan },
  { re: /^\/laporan\/arus-kas$/, view: arusKas },
  { re: /^\/laporan\/transaksi\/([^/]+)$/, view: detailTransaksi, keys: ['id'] },
  { re: /^\/pengaturan$/, view: pengaturan },
];

const appEl = document.getElementById('app');
let renderSeq = 0;
let lastPath = null;

function parseHash() {
  let raw = String(location.hash || '').replace(/^#/, '');
  if (!raw || raw === '/') raw = '/beranda';
  const qIndex = raw.indexOf('?');
  let pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const queryPart = qIndex >= 0 ? raw.slice(qIndex + 1) : '';
  if (!pathPart.startsWith('/')) pathPart = '/' + pathPart;
  pathPart = pathPart.replace(/\/+$/, '') || '/';
  return { path: pathPart, query: new URLSearchParams(queryPart) };
}

function decodeParam(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function matchRoute(path) {
  for (const route of ROUTES) {
    const m = route.re.exec(path);
    if (!m) continue;
    const params = {};
    if (route.keys) {
      route.keys.forEach((key, i) => {
        params[key] = decodeParam(m[i + 1] || '');
      });
    }
    return { route, params };
  }
  return null;
}

function makeCtx(params, query, path) {
  return {
    params,
    query,
    path,
    navigate(hash) {
      if (location.hash === hash) renderRoute();
      else location.hash = hash;
    },
    refresh() {
      renderRoute();
    },
  };
}

function renderError(err) {
  const message = (err && err.message) || 'Terjadi kesalahan yang tidak diketahui.';
  appEl.innerHTML = `<div class="boot boot--error">
    <div class="empty__icon">${icon('error')}</div>
    <h1 class="boot__title">Ups, ada kendala</h1>
    <p class="boot__text">${escapeHtml(message)}</p>
    <button type="button" class="btn btn--primary" id="boot-retry">${icon('refresh')}<span>Muat Ulang</span></button>
  </div>`;
  const btn = document.getElementById('boot-retry');
  if (btn) btn.addEventListener('click', () => location.reload());
}

function renderNotFound(path) {
  appEl.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Halaman Tidak Ditemukan', back: '#/beranda' })}
    <main class="page">
      ${emptyState({
        iconName: 'explore_off',
        title: 'Halaman tidak ditemukan',
        text: `Alamat "${path}" tidak tersedia di AgentlyGo.`,
        actionHtml: `<a class="btn btn--primary" href="#/beranda">${icon('home')} Kembali ke Beranda</a>`,
      })}
    </main>
  </div>`;
}

async function renderRoute() {
  const seq = ++renderSeq;
  const { path, query } = parseHash();
  const matched = matchRoute(path);
  if (!matched) {
    renderNotFound(path);
    return;
  }
  const ctx = makeCtx(matched.params, query, path);
  try {
    await matched.route.view.render(appEl, ctx);
    if (seq !== renderSeq) return;
    if (lastPath !== path) {
      lastPath = path;
      window.scrollTo(0, 0);
    }
  } catch (err) {
    if (seq !== renderSeq) return;
    console.error('AgentlyGo render error:', err);
    renderError(err);
  }
}

async function init() {
  try {
    await loadAll();
  } catch (err) {
    renderError(err);
    return;
  }
  const raw = String(location.hash || '');
  if (!raw || raw === '#' || raw === '#/') {
    try {
      history.replaceState(null, '', '#/beranda');
    } catch {
      location.hash = '#/beranda';
    }
  }
  window.addEventListener('hashchange', renderRoute);
  await renderRoute();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service worker gagal didaftarkan:', err);
    });
  });
}

init();
