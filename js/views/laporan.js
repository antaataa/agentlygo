import { state, getCustomer } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatDate, formatRp, formatDateTime, shortRp, axisRp, niceMax } from '../utils.js';
import { icon, topbarMain, bottomNav, badge } from '../ui.js';
import { openPenjualanSheet, openBonSheet } from '../sheets.js';

let activePeriod = 'today';

const TABS = [
  { id: 'today', label: 'Hari Ini' },
  { id: 'week', label: 'Minggu Ini' },
  { id: 'month', label: 'Bulan Ini' },
];

const PERIOD_TITLES = {
  today: 'Hari Ini',
  week: 'Minggu Ini',
  month: 'Bulan Ini',
  all: 'Semua Waktu',
};

export function render(root, ctx) {
  const periodParam = ctx.query.get('period');
  if (periodParam === 'all') activePeriod = 'all';
  else if (periodParam === 'today' || periodParam === 'week' || periodParam === 'month') activePeriod = periodParam;

  const now = new Date();
  const prevActivePeriod = activePeriod;
  const range = logic.periodRange(activePeriod, now);
  const periodSales = logic.salesInRange(state.sales, range.start, range.end);
  const summary = logic.summarizeSales(periodSales);
  const piutang = logic.totalOutstanding(state.sales);
  const warungBelum = logic.customersWithDebt(state.sales);
  const debtors = logic.debtorList(state.sales, state.customers);
  const periodBreakdown = logic.salesByMethod(periodSales);
  const periodTitle = PERIOD_TITLES[prevActivePeriod];
  const periodNote = { today: 'hari ini', week: 'minggu ini', month: 'bulan ini', all: 'sejak awal' }[prevActivePeriod] || 'pada periode ini';

  const series = logic.dailySeries(state.sales, now, 7);
  const maxVal = niceMax(Math.max(...series.map((d) => d.total), 0));
  const CHART_H = 128;
  const todayKey = now.toDateString();
  const barsHtml = series
    .map((d) => {
      const h = d.total > 0 ? Math.max(6, Math.round((d.total / maxVal) * CHART_H)) : 2;
      const isToday = d.date.toDateString() === todayKey;
      return `<div class="bar-col${isToday ? ' is-today' : ''}">
        <span class="bar-col__value">${d.total > 0 ? shortRp(d.total) : ''}</span>
        <div class="bar-col__track"><div class="bar-col__fill" style="height:${h}px"></div></div>
        <span class="bar-col__label">${d.label}</span>
      </div>`;
    })
    .join('');
  const axisTop = axisRp(maxVal);
  const axisMid = axisRp(maxVal / 2);

  const top = logic.topProducts(periodSales, 5);
  const topHtml = top.length
    ? top
        .map(
          (t, i) => `<div class="top-row">
            <span class="top-row__rank">${i + 1}</span>
            <span class="top-row__name">${escapeHtml(t.nama)}</span>
            <span class="top-row__qty">${t.qty} ${escapeHtml(String(t.satuan || '').toLowerCase())}</span>
          </div>`
        )
        .join('')
    : `<div class="cart-empty">${icon('inventory_2')}<span>Belum ada produk terjual di periode ini.</span></div>`;

  const history = periodSales
    .slice()
    .sort((a, b) => new Date(b.tanggal || b.createdAt) - new Date(a.tanggal || a.createdAt));
  const historyHtml = history.length
    ? history
        .map((s) => {
          const cust = getCustomer(s.customerId);
          const status = logic.saleDisplayStatus(s);
          const isVoid = Boolean(s.voided);
          return `<a class="tx-card tx-card--report${isVoid ? ' is-void' : ''}" href="#/laporan/transaksi/${s.id}">
            <div class="tx-card__top">
              <span class="tx-card__summary">${escapeHtml(formatDateTime(s.tanggal || s.createdAt))}</span>
              <strong class="tx-card__total${isVoid ? ' is-strike' : ''}">${formatRp(s.total)}</strong>
            </div>
            <div class="tx-card__bottom">
              <span class="tx-card__name">${escapeHtml(cust ? cust.namaWarung : 'Pelanggan')}</span>
              ${badge(status)}
            </div>
            ${status === 'bon' && s.sisaTagihan > 0 ? `<div class="tx-card__sisa">Sisa bon: ${formatRp(s.sisaTagihan)}</div>` : ''}
          </a>`;
        })
        .join('')
    : `<div class="cart-empty">${icon('receipt_long')}<span>Belum ada transaksi di periode ini.</span></div>`;

  root.innerHTML = `<div class="screen">
    ${topbarMain('Laporan')}
    <main class="page">
      <div class="seg-tabs" role="tablist" aria-label="Periode laporan">
        ${TABS.map(
          (t) =>
            `<button type="button" role="tab" data-period="${t.id}" aria-selected="${t.id === prevActivePeriod}" class="seg-tab${t.id === prevActivePeriod ? ' is-active' : ''}">${t.label}</button>`
        ).join('')}
      </div>
      ${prevActivePeriod === 'all' ? `<p class="period-note">${icon('history')}<span>Menampilkan semua transaksi sejak awal</span><button type="button" class="link-btn" id="period-back">Kembali ke Hari Ini</button></p>` : ''}

      <section class="summary-grid" aria-label="Ringkasan ${periodTitle}">
        <button type="button" class="card stat-card stat-card--tap" id="lap-card-penjualan" aria-haspopup="dialog" aria-label="Lihat rincian penjualan Cash dan Transfer ${periodTitle}">
          <span class="stat-card__head"><span class="stat-card__label">Penjualan</span>${icon('payments', 'stat-card__icon stat-card__icon--primary')}</span>
          <span class="stat-card__value">${formatRp(summary.omzet)}</span>
          <span class="stat-card__sub">${periodTitle}</span>
        </button>
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Laba</span>${icon('trending_up', 'stat-card__icon stat-card__icon--success')}</div>
          <div class="stat-card__value stat-card__value--primary">${formatRp(summary.laba)}</div>
          <div class="stat-card__sub">Estimasi untung</div>
        </article>
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Transaksi</span>${icon('receipt_long', 'stat-card__icon stat-card__icon--primary')}</div>
          <div class="stat-card__value">${summary.jumlah}</div>
          <div class="stat-card__sub">nota aktif${periodSales.length !== summary.jumlah ? ` • ${periodSales.length - summary.jumlah} void` : ''}</div>
        </article>
        <button type="button" class="card stat-card stat-card--debt stat-card--tap" id="lap-card-piutang" aria-haspopup="dialog" aria-label="Lihat daftar pelanggan yang punya bon belum lunas">
          <span class="stat-card__head"><span class="stat-card__label">Total Piutang</span>${icon('schedule', 'stat-card__icon stat-card__icon--orange')}</span>
          <span class="stat-card__value stat-card__value--orange">${formatRp(piutang)}</span>
          <span class="stat-card__sub">${warungBelum} warung belum melunasi</span>
        </button>
      </section>

      <section class="card chart-card">
        <div class="chart-card__head"><h2 class="section-title">Penjualan Harian</h2><span class="section-count">7 hari terakhir</span></div>
        <div class="chart">
          <div class="chart__axis"><span>${axisTop}</span><span>${axisMid}</span><span>0</span></div>
          <div class="chart__bars">${barsHtml}</div>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Produk Terlaris</h2><span class="section-count">${PERIOD_TITLES[prevActivePeriod]}</span></div>
        <div class="card top-list">${topHtml}</div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Riwayat Transaksi</h2><span class="section-count">${history.length} nota</span></div>
        <div class="stack">${historyHtml}</div>
      </section>
    </main>
    ${bottomNav('laporan')}
  </div>`;

  root.querySelectorAll('[data-period]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activePeriod = tab.dataset.period;
      if (location.hash === '#/laporan') ctx.refresh();
      else ctx.navigate('#/laporan');
    });
  });

  const backBtn = root.querySelector('#period-back');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      activePeriod = 'today';
      ctx.navigate('#/laporan');
    });
  }

  root.querySelector('#lap-card-penjualan').addEventListener('click', () => {
    openPenjualanSheet(periodBreakdown, summary, {
      subtitle: prevActivePeriod === 'today' ? formatDate(now) : periodTitle,
      note: `Hanya penjualan Lunas ${periodNote}. Penjualan Bon belum dihitung sampai dibayar.`,
    });
  });
  root.querySelector('#lap-card-piutang').addEventListener('click', () => {
    openBonSheet(debtors, ctx);
  });
}
