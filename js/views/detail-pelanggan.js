import { state, getCustomer } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, formatDate, formatDateTime } from '../utils.js';
import { icon, bottomNav, badge, emptyState } from '../ui.js';

function paymentLabel(payment) {
  if (payment.jenis === 'pelunasan') return 'Pelunasan Bon';
  if (payment.jenis === 'sebagian') return 'Bayar Sebagian';
  return 'Pembayaran Bon';
}

export function render(root, ctx) {
  const customer = getCustomer(ctx.params.id);
  if (!customer) {
    root.innerHTML = `<div class="screen"><main class="page">
      ${emptyState({
        iconName: 'person_off',
        title: 'Pelanggan tidak ditemukan',
        text: 'Data pelanggan mungkin sudah dihapus.',
        actionHtml: '<a class="btn btn--primary" href="#/pelanggan">Kembali ke Pelanggan</a>',
      })}
    </main>${bottomNav('pelanggan')}</div>`;
    return;
  }

  const debt = logic.customerDebt(state.sales, customer.id);
  const activeBon = logic.activeBonCount(state.sales, customer.id);
  const sales = state.sales
    .filter((s) => s.customerId === customer.id)
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
  const payments = state.payments
    .filter((p) => p.customerId === customer.id)
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));

  const subParts = [customer.noWa, customer.namaPemilik].filter(Boolean).map(escapeHtml).join(' • ');

  root.innerHTML = `<div class="screen">
    <header class="topbar topbar--detail">
      <a class="icon-btn" href="#/pelanggan" aria-label="Kembali">${icon('arrow_back')}</a>
      <div class="topbar__title-wrap">
        <span class="eyebrow">${escapeHtml(subParts || 'Pelanggan')}</span>
        <h1 class="topbar__title">${escapeHtml(customer.namaWarung)}</h1>
      </div>
      <a class="icon-btn" href="#/pelanggan/edit/${customer.id}" aria-label="Edit Pelanggan">${icon('edit')}</a>
    </header>
    <main class="page">
      <section class="card debt-card">
        <div class="debt-card__head">
          <span class="small-label">Total Piutang</span>
          <span class="debt-card__chip ${debt > 0 ? 'chip-bon' : 'chip-lunas'}">${debt > 0 ? `${activeBon} Bon Aktif` : 'LUNAS'}</span>
        </div>
        <p class="debt-card__amount">${formatRp(debt)}</p>
        <p class="debt-card__note">${debt > 0 ? 'Pembayaran dialokasikan ke bon tertua lebih dulu (FIFO).' : 'Tidak ada tagihan yang belum dibayar.'}</p>
        <div class="debt-card__actions">
          <a class="btn btn--primary${debt > 0 ? '' : ' is-disabled'}" href="#/pelanggan/${customer.id}/bayar-bon"${debt > 0 ? '' : ' aria-disabled="true" tabindex="-1"'}>${icon('payments')}<span>Bayar Bon</span></a>
          <a class="btn btn--outline" href="#/pelanggan/edit/${customer.id}">${icon('edit')}<span>Edit</span></a>
        </div>
      </section>

      ${customer.alamat || customer.catatan ? `<section class="card info-card">
        ${customer.alamat ? `<div class="info-row">${icon('location_on')}<span>${escapeHtml(customer.alamat)}</span></div>` : ''}
        ${customer.catatan ? `<div class="info-row">${icon('notes')}<span>${escapeHtml(customer.catatan)}</span></div>` : ''}
      </section>` : ''}

      <section class="section">
        <div class="section-head"><h2 class="section-title">Riwayat Transaksi</h2><span class="section-count">${sales.length} transaksi</span></div>
        <div class="stack">
          ${sales.length === 0
            ? `<div class="cart-empty">${icon('receipt_long')}<span>Belum ada transaksi untuk pelanggan ini.</span></div>`
            : sales
                .map((s) => {
                  const status = logic.saleDisplayStatus(s);
                  const isVoid = Boolean(s.voided);
                  return `<a class="tx-card${isVoid ? ' is-void' : ''}" href="#/laporan/transaksi/${s.id}">
                    <div class="tx-card__row">
                      <span class="tx-card__date">${escapeHtml(formatDateTime(s.tanggal))}</span>
                      ${badge(status)}
                    </div>
                    <div class="tx-card__row">
                      <span class="tx-card__total${isVoid ? ' is-strike' : ''}">${formatRp(s.total)}</span>
                      ${status === 'bon' && s.sisaTagihan > 0 ? `<span class="tx-card__sisa">Sisa bon: ${formatRp(s.sisaTagihan)}</span>` : ''}
                    </div>
                    <p class="tx-card__meta">${isVoid ? 'Dibatalkan' : `${s.items.length} item • ${escapeHtml(s.items.map((i) => i.nama).join(', '))}`}</p>
                  </a>`;
                })
                .join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Riwayat Pembayaran</h2><span class="section-count">${payments.length} catatan</span></div>
        <div class="stack">
          ${payments.length === 0
            ? `<div class="cart-empty">${icon('payments')}<span>Belum ada pembayaran bon.</span></div>`
            : payments
                .map(
                  (p) => `<article class="pay-card">
                    <div class="pay-card__main">
                      <span class="pay-card__title">${escapeHtml(paymentLabel(p))}</span>
                      <span class="pay-card__meta">${escapeHtml([formatDateTime(p.tanggal), logic.payMethodLabel(p.metode)].filter(Boolean).join(' • '))}</span>
                      ${p.catatan ? `<span class="pay-card__note">${escapeHtml(p.catatan)}</span>` : ''}
                    </div>
                    <span class="pay-card__amount">+ ${formatRp(p.jumlah)}</span>
                  </article>`
                )
                .join('')}
        </div>
      </section>
    </main>
    ${bottomNav('pelanggan')}
  </div>`;

  const bayarBtn = root.querySelector('.debt-card__actions .btn--primary');
  if (bayarBtn) {
    bayarBtn.addEventListener('click', (e) => {
      if (debt <= 0) {
        e.preventDefault();
      }
    });
  }
}
