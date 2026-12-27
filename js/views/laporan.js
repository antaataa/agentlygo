import { state, getCustomer } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, formatDateTime, shortRp, axisRp, niceMax, signedRp } from '../utils.js';
import { icon, topbarMain, bottomNav, badge } from '../ui.js';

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
  const cash = logic.cashFlowInRange(
    { sales: state.sales, payments: state.payments, purchases: state.purchases },
    range.start,
    range.end
  );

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

      <section class="summary-grid" aria-label="Ringkasan ${PERIOD_TITLES[prevActivePeriod]}">
        <article class="card stat-card">
          <div class="stat-card__head"><span class="stat-card__label">Penjualan</span>${icon('payments', 'stat-card__icon stat-card__icon--primary')}</div>
          <div class="stat-card__value">${formatRp(summary.omzet)}</div>
          <div class="stat-card__sub">${PERIOD_TITLES[prevActivePeriod]}</div>
        </article>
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
        <article class="card stat-card stat-card--debt">
          <div class="stat-card__head"><span class="stat-card__label">Total Piutang</span>${icon('schedule', 'stat-card__icon stat-card__icon--orange')}</div>
          <div class="stat-card__value stat-card__value--orange">${formatRp(piutang)}</div>
          <div class="stat-card__sub">Semua bon belum lunas</div>
        </article>
      </section>

      <section class="card cash-summary-card">
        <div class="cash-summary-card__head">
          <h2 class="section-title">Arus Kas</h2>
          <a class="link-btn" href="#/laporan/arus-kas?period=${prevActivePeriod}">Lihat Arus Kas</a>
        </div>
        <p class="cash-summary-card__period">${PERIOD_TITLES[prevActivePeriod]}</p>
        <div class="cash-mini-grid">
          <div class="cash-mini">
            <span class="cash-mini__label">Uang Masuk</span>
            <strong class="cash-mini__value cash-mini__value--in">${formatRp(cash.masuk)}</strong>
          </div>
          <div class="cash-mini">
            <span class="cash-mini__label">Uang Keluar</span>
            <strong class="cash-mini__value cash-mini__value--out">${formatRp(cash.keluar)}</strong>
          </div>
        </div>
        <div class="cash-net-row">
          <span>Selisih (Arus Kas Bersih)</span>
          <strong class="cash-net-row__value ${cash.bersih < 0 ? 'is-out' : 'is-in'}">${signedRp(cash.bersih)}</strong>
        </div>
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
}
