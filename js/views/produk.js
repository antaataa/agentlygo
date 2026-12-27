import { state } from '../store.js';
import * as logic from '../logic.js';
import { formatRp, escapeHtml } from '../utils.js';
import { icon, topbarMain, bottomNav, badge, emptyState } from '../ui.js';

export function render(root, ctx) {
  const filter = ctx.query.get('filter') || '';
  let search = '';

  root.innerHTML = `<div class="screen">
    ${topbarMain('Produk Grosir')}
    <main class="page">
      <div class="search-box">${icon('search')}<input id="produk-search" class="search-input" type="search" placeholder="Cari produk..." autocomplete="off" aria-label="Cari produk"></div>
      <div class="list-meta"><span>Semua produk dijual dalam satuan utuh (non-eceran)</span><span class="list-meta__count" id="produk-count"></span></div>
      ${filter === 'low' ? `<div class="filter-banner"><span>Menampilkan stok menipis &amp; habis</span><a class="link-btn" href="#/produk">Tampilkan semua</a></div>` : ''}
      <div id="produk-list" class="stack"></div>
      <a class="fab" href="#/produk/baru">${icon('add')}<span>Tambah Produk</span></a>
    </main>
    ${bottomNav('produk')}
  </div>`;

  const listEl = root.querySelector('#produk-list');
  const countEl = root.querySelector('#produk-count');
  const searchEl = root.querySelector('#produk-search');

  function getVisible() {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (filter === 'low' && logic.stockStatus(p) === 'aman') return false;
      if (q && !String(p.nama).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function draw() {
    const items = getVisible();
    countEl.textContent = `${items.length} produk`;
    if (state.products.length === 0) {
      listEl.innerHTML = emptyState({
        iconName: 'inventory_2',
        title: 'Belum ada produk',
        text: 'Tambahkan produk grosir pertama untuk mulai mencatat stok dan penjualan.',
        actionHtml: `<a class="btn btn--primary" href="#/produk/baru">${icon('add')} Tambah Produk</a>`,
      });
      return;
    }
    if (items.length === 0) {
      const isLowOnly = filter === 'low' && !search.trim();
      listEl.innerHTML = emptyState({
        iconName: isLowOnly ? 'verified' : 'search_off',
        title: isLowOnly ? 'Stok aman semua' : 'Produk tidak ditemukan',
        text: isLowOnly ? 'Tidak ada produk yang menipis atau habis.' : 'Coba kata kunci lain.',
      });
      return;
    }
    listEl.innerHTML = items
      .map((p) => {
        const st = logic.stockStatus(p);
        return `<article class="card product-card" data-edit="${p.id}" role="button" tabindex="0">
          <div class="product-card__top">
            <h3 class="product-card__name">${escapeHtml(p.nama)}</h3>
            ${st !== 'aman' ? badge(st) : ''}
          </div>
          <div class="product-card__meta">
            <span class="chip-unit">${escapeHtml(p.satuan)}</span>
            <span class="muted-strong">Stok: ${p.stok}</span>
          </div>
          <div class="product-card__divider"></div>
          <div class="product-card__bottom">
            <div><span class="small-label">Harga Jual</span><div class="price-lg">${formatRp(p.hargaJual)}</div></div>
            <a class="btn btn--outline btn--sm" href="#/restok?product=${p.id}">${icon('add_box')}<span>Restok</span></a>
          </div>
        </article>`;
      })
      .join('');
  }

  searchEl.addEventListener('input', () => {
    search = searchEl.value;
    draw();
  });

  listEl.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const card = e.target.closest('[data-edit]');
    if (card) ctx.navigate(`#/produk/edit/${card.dataset.edit}`);
  });
  listEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const card = e.target.closest('[data-edit]');
    if (card) {
      e.preventDefault();
      ctx.navigate(`#/produk/edit/${card.dataset.edit}`);
    }
  });

  draw();
}
