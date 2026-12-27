import { state, getSale, getCustomer } from '../store.js';
import { escapeHtml, formatRp } from '../utils.js';
import { saleDisplayStatus, payMethodLabel } from '../logic.js';
import { icon, badge, emptyState } from '../ui.js';
import { receiptPreviewHtml, shareReceiptToWhatsApp } from '../receipt.js';

export function render(root, ctx) {
  const sale = getSale(ctx.params.id);
  if (!sale) {
    root.innerHTML = `<div class="screen screen--sub"><main class="page">
      ${emptyState({
        iconName: 'receipt_long',
        title: 'Transaksi tidak ditemukan',
        text: 'Data transaksi tidak tersedia.',
        actionHtml: '<a class="btn btn--primary" href="#/beranda">Kembali ke Beranda</a>',
      })}
    </main></div>`;
    return;
  }
  const customer = getCustomer(sale.customerId) || null;
  const status = saleDisplayStatus(sale);
  const methodLabel = payMethodLabel(sale.metode);
  const sisaHtml =
    status === 'bon'
      ? `<span class="success-status-note">Sisa: ${formatRp(sale.sisaTagihan)}</span>${badge(status)}`
      : badge(status);

  root.innerHTML = `<div class="screen success-screen">
    <main class="page success-page">
      <div class="success-hero">
        <div class="success-icon">${icon('check_circle')}</div>
        <h1 class="success-title">Penjualan Tersimpan</h1>
        <p class="success-sub">Data aman tersimpan offline di HP</p>
      </div>

      <div class="card success-summary">
        <div class="kv-row"><span class="kv-label">Pelanggan</span><span class="kv-value">${escapeHtml(customer ? customer.namaWarung : 'Pelanggan')}</span></div>
        <div class="kv-row"><span class="kv-label">Total</span><span class="kv-value kv-value--lg">${formatRp(sale.total)}</span></div>
        ${methodLabel ? `<div class="kv-row"><span class="kv-label">Metode</span><span class="kv-value">${escapeHtml(methodLabel)}</span></div>` : ''}
        <div class="kv-row kv-row--divider"><span class="kv-label">Status</span><span class="kv-value success-status">${sisaHtml}</span></div>
      </div>

      <div class="receipt-preview">
        <span class="receipt-preview__label">Pratinjau Struk</span>
        ${receiptPreviewHtml(sale, customer, state.settings)}
      </div>

      <div class="success-actions">
        <button type="button" class="btn btn--primary btn--block" id="share-receipt">${icon('share')}<span>Bagikan Struk ke WhatsApp</span></button>
        <a class="btn btn--outline btn--block" href="#/beranda">Selesai</a>
      </div>
    </main>
  </div>`;

  root.querySelector('#share-receipt').addEventListener('click', () => {
    shareReceiptToWhatsApp(sale, customer, state.settings);
  });
}
