import { state, getSale, getCustomer, voidSale } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, formatDateTime, formatDate } from '../utils.js';
import { icon, topbarSub, bindBackButtons, badge, emptyState, confirmDialog, toast } from '../ui.js';
import { shareReceiptToWhatsApp } from '../receipt.js';

export function render(root, ctx) {
  const sale = getSale(ctx.params.id);
  if (!sale) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Detail Transaksi', back: '#/laporan' })}
      <main class="page">${emptyState({
        iconName: 'receipt_long',
        title: 'Transaksi tidak ditemukan',
        text: 'Data transaksi tidak tersedia atau sudah terhapus.',
        actionHtml: '<a class="btn btn--primary" href="#/laporan">Kembali ke Laporan</a>',
      })}</main>
    </div>`;
    return;
  }

  const customer = getCustomer(sale.customerId) || null;
  const status = logic.saleDisplayStatus(sale);
  const methodLabel = logic.payMethodLabel(sale.metode);
  const canVoid = logic.canVoidSale(sale, state.payments);
  const isBonWithPayment = sale.status === 'bon' && !sale.voided && !canVoid;

  const itemsHtml = (sale.items || [])
    .map(
      (it) => `<div class="item-row">
        <div class="item-row__main">
          <span class="item-row__name">${escapeHtml(it.nama)}</span>
          <span class="item-row__meta">${it.qty} ${escapeHtml(it.satuan)} × ${formatRp(it.hargaJual)}</span>
        </div>
        <strong class="item-row__subtotal">${formatRp(it.qty * it.hargaJual)}</strong>
      </div>`
    )
    .join('');

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Detail Transaksi', backJs: true })}
    <main class="page">
      ${sale.voided ? `<div class="banner banner--danger">${icon('info')}<span>Transaksi ini dibatalkan (Void)${sale.voidedAt ? ` pada ${escapeHtml(formatDateTime(sale.voidedAt))}` : ''}. Stok barang sudah dikembalikan.</span></div>` : ''}

      <section class="card detail-card">
        <div class="detail-head">
          <div>
            <span class="small-label">Pelanggan</span>
            <h2 class="detail-head__name">${escapeHtml(customer ? customer.namaWarung : 'Pelanggan')}</h2>
            <p class="detail-head__date">${escapeHtml(formatDateTime(sale.tanggal || sale.createdAt))}</p>
          </div>
          ${badge(status)}
        </div>
        <div class="detail-items">${itemsHtml || '<p class="muted-text">Tidak ada item.</p>'}</div>
        <div class="detail-totals">
          <div class="kv-row"><span class="kv-label">Total</span><span class="kv-value kv-value--lg">${formatRp(sale.total)}</span></div>
          ${methodLabel ? `<div class="kv-row"><span class="kv-label">Metode Pembayaran</span><span class="kv-value">${escapeHtml(methodLabel)}</span></div>` : ''}
          <div class="kv-row"><span class="kv-label">Laba</span><span class="kv-value kv-value--success">${formatRp(sale.laba)}</span></div>
          ${status === 'bon' && sale.sisaTagihan > 0 ? `<div class="kv-row kv-row--divider"><span class="kv-label">Sisa Tagihan (Bon)</span><span class="kv-value kv-value--orange">${formatRp(sale.sisaTagihan)}</span></div>` : ''}
        </div>
      </section>

      ${sale.status === 'bon' && !sale.voided
        ? `<div class="detail-pay-actions">
            ${customer && sale.sisaTagihan > 0 ? `<a class="btn btn--primary btn--block" href="#/pelanggan/${customer.id}/bayar-bon">${icon('payments')}<span>Bayar Bon</span></a>` : ''}
            ${customer ? `<a class="btn btn--outline btn--block" href="#/pelanggan/${customer.id}">${icon('person')}<span>Lihat Pelanggan</span></a>` : ''}
          </div>`
        : ''}

      ${!sale.voided ? `<button type="button" class="btn btn--outline btn--block" id="share-receipt">${icon('share')}<span>Bagikan Struk ke WhatsApp</span></button>` : ''}

      ${!sale.voided && canVoid ? `<button type="button" class="btn btn--danger-outline btn--block" id="void-sale">${icon('cancel')}<span>Batalkan Transaksi (Void)</span></button>` : ''}
      ${isBonWithPayment ? `<div class="banner">${icon('lock')}<span>Bon ini sudah memiliki pembayaran sehingga tidak bisa dibatalkan.</span></div>` : ''}

      <p class="detail-footnote">${sale.voided ? 'Transaksi void tetap tercatat untuk jejak audit.' : 'Void hanya untuk transaksi yang salah catat. Stok otomatis dikembalikan.'}</p>
    </main>
  </div>`;

  bindBackButtons(root);

  const shareBtn = root.querySelector('#share-receipt');
  if (shareBtn) {
    shareBtn.addEventListener('click', () => {
      shareReceiptToWhatsApp(sale, customer, state.settings);
    });
  }

  const voidBtn = root.querySelector('#void-sale');
  if (voidBtn) {
    voidBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Batalkan transaksi ini?',
        message: `Stok barang akan dikembalikan dan transaksi tanggal ${formatDate(sale.tanggal || sale.createdAt)} ditandai VOID. Tindakan ini tidak bisa dibatalkan.`,
        confirmText: 'Ya, Batalkan',
        cancelText: 'Kembali',
        danger: true,
      });
      if (!ok) return;
      voidBtn.disabled = true;
      try {
        await voidSale(sale.id);
        toast('Transaksi dibatalkan (VOID). Stok sudah dikembalikan.');
        ctx.refresh();
      } catch (err) {
        toast(err.message || 'Gagal membatalkan transaksi.');
        voidBtn.disabled = false;
      }
    });
  }
}
