import { state, getCustomer } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, formatDateTime, signedRp } from '../utils.js';
import { icon, topbarSub } from '../ui.js';

const PERIODS = [
  { id: 'today', label: 'Hari Ini' },
  { id: 'week', label: 'Minggu Ini' },
  { id: 'month', label: 'Bulan Ini' },
  { id: 'all', label: 'Semua' },
];

const PERIOD_TITLES = {
  today: 'Hari Ini',
  week: 'Minggu Ini',
  month: 'Bulan Ini',
  all: 'Semua Waktu',
};

const METHOD_ROWS = [
  { key: 'cash', label: 'Cash' },
  { key: 'transfer', label: 'Transfer' },
  { key: 'other', label: 'Tanpa metode' },
];

function methodLabel(metode) {
  return logic.payMethodLabel(metode) || 'Tanpa metode';
}

function mutationHtml(m) {
  const isIn = m.arah === 'masuk';
  let title = '';
  let metaLines = [];
  let href = '';
  if (m.type === 'sale') {
    const cust = getCustomer(m.customerId);
    title = 'Penjualan Lunas';
    metaLines = [cust ? cust.namaWarung : 'Pelanggan', `${methodLabel(m.metode)} • ${formatDateTime(m.tanggal)}`];
    href = `#/laporan/transaksi/${encodeURIComponent(m.id)}`;
  } else if (m.type === 'payment') {
    const cust = getCustomer(m.customerId);
    title = 'Pembayaran Bon';
    metaLines = [cust ? cust.namaWarung : 'Pelanggan', `${methodLabel(m.metode)} • ${formatDateTime(m.tanggal)}`];
  } else {
    title = 'Restok';
    const produk = m.namaProduk ? `${m.namaProduk}${m.qty ? ` (${m.qty} ${m.satuan})` : ''}` : '';
    metaLines = [
      [m.supplier || 'Tanpa supplier', produk].filter(Boolean).join(' • '),
      `${methodLabel(m.metode)} • ${formatDateTime(m.tanggal)}`,
    ];
  }
  const inner = `<span class="cash-tx__icon cash-tx__icon--${isIn ? 'in' : 'out'}">${icon(isIn ? 'south_west' : 'north_east')}</span>
    <span class="cash-tx__body">
      <span class="cash-tx__title">${escapeHtml(title)}</span>
      ${metaLines.map((line) => `<span class="cash-tx__meta">${escapeHtml(line)}</span>`).join('')}
    </span>
    <span class="cash-tx__amount cash-tx__amount--${isIn ? 'in' : 'out'}">${signedRp(isIn ? m.jumlah : -m.jumlah)}</span>`;
  if (href) return `<a class="card cash-tx" href="${href}">${inner}</a>`;
  return `<article class="card cash-tx">${inner}</article>`;
}

export function render(root, ctx) {
  const periodParam = ctx.query.get('period');
  const period = PERIODS.some((p) => p.id === periodParam) ? periodParam : 'today';
  const range = logic.periodRange(period, new Date());
  const data = { sales: state.sales, payments: state.payments, purchases: state.purchases };
  const summary = logic.cashFlowInRange(data, range.start, range.end);
  const balance = logic.cashBalance({ ...data, openingBalance: state.settings.saldoAwalKas });

  const methodRows = METHOD_ROWS.filter((row) => {
    if (row.key !== 'other') return true;
    const m = summary.byMethod.other;
    return m.masuk > 0 || m.keluar > 0;
  });
  const methodHtml = methodRows
    .map((row) => {
      const m = summary.byMethod[row.key];
      const netClass = m.bersih > 0 ? ' is-in' : m.bersih < 0 ? ' is-out' : '';
      return `<div class="cash-method-row">
        <div class="cash-method-row__top">
          <span class="cash-method-row__name">${row.label}</span>
          <strong class="cash-method-row__net${netClass}">${signedRp(m.bersih)}</strong>
        </div>
        <div class="cash-method-row__detail">Masuk ${formatRp(m.masuk)} • Keluar ${formatRp(m.keluar)}</div>
      </div>`;
    })
    .join('');

  const mutationsHtml = summary.mutations.length
    ? summary.mutations.map(mutationHtml).join('')
    : `<div class="cart-empty">${icon('swap_vert')}<span>Belum ada uang masuk atau keluar di periode ini.</span></div>`;
  const netClass = summary.bersih < 0 ? 'cash-net-row__value is-out' : 'cash-net-row__value is-in';

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Arus Kas', back: `#/laporan?period=${period}` })}
    <main class="page">
      <section class="card cash-hero">
        <span class="small-label">Saldo Kas Saat Ini</span>
        <p class="cash-hero__amount${balance.saldo < 0 ? ' is-negative' : ''}">${formatRp(balance.saldo)}</p>
        <p class="cash-hero__note">Uang awal ${formatRp(balance.opening)} + masuk ${formatRp(balance.masuk)} − keluar ${formatRp(balance.keluar)}</p>
        <a class="link-btn" href="#/pengaturan">Ubah Uang Awal</a>
      </section>

      <div class="seg-tabs seg-tabs--4" role="tablist" aria-label="Periode arus kas">
        ${PERIODS.map(
          (p) =>
            `<button type="button" role="tab" data-cash-period="${p.id}" aria-selected="${p.id === period}" class="seg-tab${p.id === period ? ' is-active' : ''}">${p.label}</button>`
        ).join('')}
      </div>

      <section class="summary-grid" aria-label="Ringkasan arus kas ${PERIOD_TITLES[period]}">
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Uang Masuk</span>${icon('south_west', 'stat-card__icon stat-card__icon--success')}</div>
          <div class="stat-card__value cash-mini__value--in">${formatRp(summary.masuk)}</div>
          <div class="stat-card__sub">Jual lunas ${formatRp(summary.penjualanLunas)} • Bayar bon ${formatRp(summary.bayarBon)}</div>
        </article>
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Uang Keluar</span>${icon('north_east', 'stat-card__icon stat-card__icon--orange')}</div>
          <div class="stat-card__value cash-mini__value--out">${formatRp(summary.keluar)}</div>
          <div class="stat-card__sub">Restok ${formatRp(summary.restok)}</div>
        </article>
        <article class="card stat-card stat-card--wide">
          <div class="stat-card__head"><span class="stat-card__label">Selisih (Arus Kas Bersih)</span>${icon('swap_vert', 'stat-card__icon stat-card__icon--primary')}</div>
          <div class="stat-card__value ${summary.bersih < 0 ? 'cash-mini__value--out' : 'cash-mini__value--in'}">${signedRp(summary.bersih)}</div>
          <div class="stat-card__sub">${PERIOD_TITLES[period]} • uang masuk − uang keluar</div>
        </article>
      </section>

      <section class="card cash-method-card">
        <div class="section-head"><h2 class="section-title">Per Metode</h2><span class="section-count">${PERIOD_TITLES[period]}</span></div>
        ${methodHtml}
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Riwayat Uang Masuk &amp; Keluar</h2><span class="section-count">${summary.mutations.length} catatan</span></div>
        <div class="stack">${mutationsHtml}</div>
      </section>

      <p class="cash-footnote">${icon('info')}<span>Transaksi yang dibatalkan (void) tidak dihitung. Penjualan Bon baru masuk kas saat pelanggan membayar, termasuk pembayaran sebagian.</span></p>
    </main>
  </div>`;

  root.querySelectorAll('[data-cash-period]').forEach((tab) => {
    tab.addEventListener('click', () => {
      ctx.navigate(`#/laporan/arus-kas?period=${tab.dataset.cashPeriod}`);
    });
  });
}
