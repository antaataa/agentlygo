import { state } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp } from '../utils.js';
import { icon, topbarMain, bottomNav, badge, emptyState } from '../ui.js';

let q = '';

export function render(root) {
  const sorted = [...state.customers].sort((a, b) => String(a.namaWarung).localeCompare(String(b.namaWarung), 'id'));

  root.innerHTML = `<div class="screen">
    ${topbarMain('Pelanggan')}
    <main class="page">
      <div class="list-head">
        <div>
          <h2 class="list-head__title">Daftar Warung & Toko</h2>
          <p class="list-head__meta" id="cust-meta">Daftar toko & catatan piutang • ${sorted.length} pelanggan</p>
        </div>
      </div>
      <div class="search-box">${icon('search')}<input id="cust-search" class="search-input" type="search" value="${escapeHtml(q)}" placeholder="Cari nama warung atau alamat..." autocomplete="off" aria-label="Cari pelanggan"></div>
      <div id="cust-list" class="stack"></div>
    </main>
    <a class="fab" href="#/pelanggan/baru" aria-label="Tambah Pelanggan">${icon('person_add')}<span>Tambah</span></a>
    ${bottomNav('pelanggan')}
  </div>`;

  const listEl = root.querySelector('#cust-list');
  const metaEl = root.querySelector('#cust-meta');
  const searchEl = root.querySelector('#cust-search');

  function draw() {
    const term = q.trim().toLowerCase();
    const termDigits = term.replace(/\D/g, '');
    const filtered = sorted.filter((c) => {
      if (!term) return true;
      if (String(c.namaWarung).toLowerCase().includes(term)) return true;
      if (String(c.namaPemilik || '').toLowerCase().includes(term)) return true;
      if (String(c.alamat || '').toLowerCase().includes(term)) return true;
      if (termDigits && String(c.noWa || '').replace(/\D/g, '').includes(termDigits)) return true;
      return false;
    });
    metaEl.textContent = `Daftar toko & catatan piutang • ${sorted.length} pelanggan`;

    if (!sorted.length) {
      listEl.innerHTML = emptyState({
        iconName: 'groups',
        title: 'Belum ada pelanggan',
        text: 'Tambahkan warung atau toko langganan agar penjualan dan bon tercatat rapi.',
        actionHtml: `<a class="btn btn--primary" href="#/pelanggan/baru">${icon('person_add')} Tambah Pelanggan</a>`,
      });
      return;
    }
    if (!filtered.length) {
      listEl.innerHTML = `<div class="cart-empty">${icon('search_off')}<span>Pelanggan tidak ditemukan.</span></div>`;
      return;
    }
    listEl.innerHTML = filtered
      .map((c) => {
        const debt = logic.customerDebt(state.sales, c.id);
        const activeBon = logic.activeBonCount(state.sales, c.id);
        const side =
          debt > 0
            ? `<span class="cust-card__debt">${formatRp(debt)}</span><span class="cust-card__badges">${badge('bon')}<span class="badge badge--muted">${activeBon} bon</span></span>`
            : badge('lunas');
        return `<a class="cust-card" href="#/pelanggan/${c.id}">
          <span class="cust-card__avatar">${icon('storefront')}</span>
          <span class="cust-card__main">
            <span class="cust-card__name">${escapeHtml(c.namaWarung)}</span>
            <span class="cust-card__meta">${escapeHtml(c.alamat || 'Belum ada alamat')}</span>
          </span>
          <span class="cust-card__side">${side}</span>
        </a>`;
      })
      .join('');
  }

  searchEl.addEventListener('input', () => {
    q = searchEl.value;
    draw();
  });

  draw();
}
