import { escapeHtml, formatDateTime, formatRp, normalizeWa } from './utils.js';
import { saleDisplayStatus, payMethodLabel } from './logic.js';

function statusLabel(sale) {
  const status = saleDisplayStatus(sale);
  if (status === 'void') return 'VOID - Dibatalkan';
  if (status === 'bon') return `BON - Sisa: ${formatRp(sale.sisaTagihan)}`;
  const method = payMethodLabel(sale.metode);
  return method ? `Status: LUNAS (${method})` : 'Status: LUNAS';
}

export function buildReceiptText(sale, customer, settings = {}) {
  const lines = [];
  lines.push('AgentlyGo');
  const shop = String(settings.namaUsaha || '').trim();
  if (shop) lines.push(shop);
  lines.push(formatDateTime(sale.tanggal || sale.createdAt));
  lines.push('');
  lines.push(`Pelanggan: ${customer ? customer.namaWarung : 'Pelanggan'}`);
  lines.push('------------------------------');
  for (const it of sale.items || []) {
    lines.push(it.nama);
    lines.push(`${it.qty} ${it.satuan} x ${formatRp(it.hargaJual)} = ${formatRp(it.qty * it.hargaJual)}`);
    lines.push('');
  }
  lines.push('------------------------------');
  lines.push(`Total: ${formatRp(sale.total)}`);
  const status = saleDisplayStatus(sale);
  if (status === 'void') lines.push('VOID - Transaksi dibatalkan');
  else if (status === 'bon') lines.push(`BON - Sisa: ${formatRp(sale.sisaTagihan)}`);
  else {
    const method = payMethodLabel(sale.metode);
    lines.push(method ? `Status: LUNAS (${method})` : 'Status: LUNAS');
  }
  lines.push('------------------------------');
  lines.push('Terima kasih sudah berbelanja!');
  return lines.join('\n');
}

export function receiptPreviewHtml(sale, customer, settings = {}) {
  const shop = String(settings.namaUsaha || '').trim();
  const status = saleDisplayStatus(sale);
  const items = (sale.items || [])
    .map(
      (it) => `<div class="receipt__item">
        <div class="receipt__item-name">${escapeHtml(it.nama)}</div>
        <div class="receipt__item-line">${it.qty} ${escapeHtml(it.satuan)} x ${formatRp(it.hargaJual)} = ${formatRp(it.qty * it.hargaJual)}</div>
      </div>`
    )
    .join('');
  return `<div class="receipt">
    <div class="receipt__brand">AgentlyGo</div>
    ${shop ? `<div class="receipt__shop">${escapeHtml(shop)}</div>` : ''}
    <div class="receipt__date">${escapeHtml(formatDateTime(sale.tanggal || sale.createdAt))}</div>
    <div class="receipt__dash"></div>
    <div class="receipt__row"><span>Pelanggan:</span><strong>${escapeHtml(customer ? customer.namaWarung : 'Pelanggan')}</strong></div>
    <div class="receipt__dash"></div>
    ${items}
    <div class="receipt__dash"></div>
    <div class="receipt__row receipt__row--total"><span>Total</span><strong>${formatRp(sale.total)}</strong></div>
    <div class="receipt__status${status === 'bon' ? ' is-bon' : ''}${status === 'void' ? ' is-void' : ''}">${escapeHtml(statusLabel(sale))}</div>
    <div class="receipt__dash"></div>
    <div class="receipt__thanks">Terima kasih sudah berbelanja!</div>
  </div>`;
}

export function shareReceiptToWhatsApp(sale, customer, settings = {}) {
  const text = buildReceiptText(sale, customer, settings);
  const wa = normalizeWa(customer ? customer.noWa : '');
  const url = wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener');
}
