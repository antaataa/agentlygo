import { state, getPurchase, getProduct } from '../store.js';
import { cashBalances, normalizePayMethod, payMethodLabel } from '../logic.js';
import { escapeHtml, formatDate, formatRp } from '../utils.js';
import { icon, emptyState } from '../ui.js';

export function render(root, ctx) {
  const purchase = getPurchase(ctx.params.id);
  if (!purchase) {
    root.innerHTML = `<div class="screen screen--sub"><main class="page">
      ${emptyState({
        iconName: 'inventory_2',
        title: 'Data restok tidak ditemukan',
        text: 'Restok mungkin sudah terhapus.',
        actionHtml: '<a class="btn btn--primary" href="#/produk">Kembali ke Produk</a>',
      })}
    </main></div>`;
    return;
  }
  const product = getProduct(purchase.productId);
  const stokNow = product ? `${product.stok} ${escapeHtml(product.satuan)}` : '-';
  const methodLabel = payMethodLabel(purchase.metode);
  const balances = cashBalances({ sales: state.sales, payments: state.payments, purchases: state.purchases });
  const saldoMethod = normalizePayMethod(purchase.metode);
  const saldoNow = balances[saldoMethod];
  const saldoLabel = payMethodLabel(saldoMethod);

  root.innerHTML = `<div class="screen screen--sub success-screen">
    <main class="page success-page">
      <div class="success-hero">
        <div class="success-icon">${icon('check_circle')}</div>
        <h1 class="success-title">Restok Tersimpan</h1>
        <p class="success-sub">Stok bertambah dan tercatat offline di HP</p>
      </div>
      <div class="card success-summary">
        <div class="kv-row"><span class="kv-label">Produk</span><span class="kv-value">${escapeHtml(purchase.namaProduk)}</span></div>
        <div class="kv-row"><span class="kv-label">Jumlah</span><span class="kv-value">${purchase.qty} ${escapeHtml(purchase.satuan)}</span></div>
        <div class="kv-row"><span class="kv-label">Harga Modal</span><span class="kv-value">${formatRp(purchase.hargaModal)} / ${escapeHtml(purchase.satuan)}</span></div>
        <div class="kv-row"><span class="kv-label">Total Bayar</span><span class="kv-value kv-value--lg">${formatRp(purchase.total)}</span></div>
        ${methodLabel ? `<div class="kv-row"><span class="kv-label">Metode Bayar</span><span class="kv-value">${escapeHtml(methodLabel)}</span></div>` : ''}
        <div class="kv-row"><span class="kv-label">Saldo ${escapeHtml(saldoLabel)} Sekarang</span><span class="kv-value${saldoNow < 0 ? ' kv-value--negative' : ''}">${formatRp(saldoNow)}</span></div>
        <div class="kv-row"><span class="kv-label">Supplier</span><span class="kv-value">${escapeHtml(purchase.supplier)}</span></div>
        <div class="kv-row"><span class="kv-label">Stok Sekarang</span><span class="kv-value">${stokNow}</span></div>
        <div class="kv-row kv-row--divider"><span class="kv-label">Tanggal</span><span class="kv-value">${escapeHtml(formatDate(purchase.tanggal))}</span></div>
      </div>
      <div class="banner banner--success">${icon('check_circle')}<span>Restok selalu lunas ke grosir. Harga modal rata-rata produk sudah diperbarui.</span></div>
      <div class="success-actions">
        <a class="btn btn--primary btn--block" href="#/restok">Restok Lagi</a>
        <a class="btn btn--outline btn--block" href="#/produk">Selesai</a>
      </div>
    </main>
  </div>`;
}
