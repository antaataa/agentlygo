import { state } from '../store.js';
import * as logic from '../logic.js';
import { formatRp, formatDate, formatTime, formatBackupRelative, greeting, itemSummary, escapeHtml } from '../utils.js';
import { icon, topbarMain, bottomNav, badge } from '../ui.js';
import { openPenjualanSheet, openBonSheet } from '../sheets.js';

export function render(root, ctx) {
  const now = new Date();
  const range = logic.periodRange('today', now);
  const todaySales = logic.salesInRange(state.sales, range.start, range.end).filter((s) => !s.voided);
  const summary = logic.summarizeSales(todaySales);
  const piutang = logic.totalOutstanding(state.sales);
  const bonAktif = logic.activeBonCount(state.sales);
  const warungBelum = logic.customersWithDebt(state.sales);
  const todayMoney = logic.moneyByMethod({
    sales: todaySales,
    payments: logic.recordsInRange(state.payments, range.start, range.end),
    purchases: logic.recordsInRange(state.purchases, range.start, range.end),
  });
  const debtors = logic.debtorList(state.sales, state.customers);
  const lowStock = state.products
    .filter((p) => logic.stockStatus(p) !== 'aman')
    .sort((a, b) => {
      const sa = a.stok <= 0 ? 0 : 1;
      const sb = b.stok <= 0 ? 0 : 1;
      return sa - sb || a.stok - b.stok || String(a.nama).localeCompare(String(b.nama), 'id');
    });
  const lowTop = lowStock.slice(0, 3);
  const recent = [...state.sales]
    .sort((a, b) => new Date(b.tanggal || b.createdAt) - new Date(a.tanggal || a.createdAt))
    .slice(0, 3);
  const lastBackup = state.settings.lastBackupAt;
  const backupText = lastBackup
    ? `Cadangan terakhir: ${formatBackupRelative(lastBackup)} • Tersimpan di HP`
    : 'Belum pernah backup • Tersimpan di HP';

  const stockCards = lowTop.length
    ? lowTop
        .map((p) => {
          const st = logic.stockStatus(p);
          return `<a class="card stock-card" href="#/produk/edit/${p.id}">
            <div class="stock-card__info">
              <h3 class="stock-card__name">${escapeHtml(p.nama)}</h3>
              <p class="stock-card__meta">Sisa: ${p.stok} ${escapeHtml(String(p.satuan).toLowerCase())} • Satuan: ${escapeHtml(String(p.satuan).toLowerCase())}</p>
            </div>
            ${badge(st)}
          </a>`;
        })
        .join('')
    : `<div class="empty-inline">${icon('check_circle')}<span>Semua stok aman.</span></div>`;

  const recentCards = recent.length
    ? recent
        .map((s) => {
          const cust = state.customers.find((c) => c.id === s.customerId);
          const st = logic.saleDisplayStatus(s);
          return `<a class="card tx-card" href="#/laporan/transaksi/${s.id}">
            <div class="tx-card__top">
              <span class="tx-card__name">${escapeHtml(cust ? cust.namaWarung : 'Pelanggan')}</span>
              <strong class="tx-card__total">${formatRp(s.total)}</strong>
            </div>
            <div class="tx-card__bottom">
              <span class="tx-card__summary">${escapeHtml(itemSummary(s.items))} • ${formatTime(s.tanggal || s.createdAt)}</span>
              ${badge(st)}
            </div>
          </a>`;
        })
        .join('')
    : `<div class="card card--empty">Belum ada transaksi.</div>`;

  root.innerHTML = `<div class="screen">
    ${topbarMain(greeting(now))}
    <main class="page">
      <section class="summary-grid" aria-label="Ringkasan hari ini">
        <button type="button" class="card stat-card stat-card--tap" id="card-penjualan" aria-haspopup="dialog" aria-label="Lihat rincian penjualan Cash dan Transfer hari ini">
          <span class="stat-card__head"><span class="stat-card__label">Penjualan</span>${icon('payments', 'stat-card__icon stat-card__icon--primary')}</span>
          <span class="stat-card__value">${formatRp(summary.omzet)}</span>
          <span class="stat-card__sub">${summary.jumlah} transaksi hari ini</span>
        </button>
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Laba</span>${icon('trending_up', 'stat-card__icon stat-card__icon--success')}</div>
          <div class="stat-card__value stat-card__value--primary">${formatRp(summary.laba)}</div>
          <div class="stat-card__sub">Untung hari ini</div>
        </article>
        <button type="button" class="card piutang-card piutang-card--tap" id="card-piutang" aria-haspopup="dialog" aria-label="Lihat daftar pelanggan yang punya bon belum lunas">
          <span class="piutang-card__info">
            <span class="stat-card__label">Total Piutang (Bon)</span>
            <span class="piutang-card__value">${formatRp(piutang)}</span>
            <span class="stat-card__sub">${warungBelum} warung belum melunasi</span>
          </span>
          ${bonAktif > 0 ? `<span class="chip-count">${bonAktif} BON</span>` : `<span class="chip-count chip-count--ok">LUNAS</span>`}
        </button>
      </section>

      <section class="quick-actions">
        <a class="btn btn--primary" href="#/jual">${icon('shopping_cart')}<span>Jual</span></a>
        <a class="btn btn--outline" href="#/restok">${icon('add_box')}<span>Restok</span></a>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Stok Menipis</h2><a class="link-btn" href="#/produk?filter=low">Lihat Semua</a></div>
        <div class="stack">${stockCards}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Transaksi Terbaru</h2><a class="link-btn" href="#/laporan?period=all">Semua</a></div>
        <div class="stack">${recentCards}</div>
      </section>

      <a class="backup-note" href="#/pengaturan">${icon('cloud_done')}<span>${escapeHtml(backupText)}</span></a>
    </main>
    ${bottomNav('beranda')}
  </div>`;

  root.querySelector('#card-penjualan').addEventListener('click', () => {
    openPenjualanSheet(todayMoney, summary, {
      subtitle: formatDate(now),
      note: 'Total uang = penjualan Lunas + bayar bon − restok.',
    });
  });
  root.querySelector('#card-piutang').addEventListener('click', () => {
    openBonSheet(debtors, ctx);
  });
}
