import { escapeHtml, formatRp } from './utils.js';
import { icon, openSheet } from './ui.js';

export function openPenjualanSheet(methods, summary, { subtitle, note }) {
  openSheet(`<div class="sheet__head">
      <div>
        <h2 class="sheet__title">Rincian Penjualan</h2>
        <p class="sheet__sub">${escapeHtml(subtitle)} • ${summary.jumlah} transaksi</p>
      </div>
      <button type="button" class="icon-btn icon-btn--subtle" data-close aria-label="Tutup">${icon('close')}</button>
    </div>
    <div class="pay-total-list">
      <div class="pay-total-card">
        <span class="pay-total-card__icon pay-total-card__icon--cash">${icon('payments')}</span>
        <span class="pay-total-card__text">
          <span class="pay-total-card__label">Total Uang Cash</span>
          <strong class="pay-total-card__value${methods.cash.total < 0 ? ' pay-total-card__value--negative' : ''}">${formatRp(methods.cash.total)}</strong>
          <span class="pay-total-card__sub">${methods.cash.count} transaksi</span>
        </span>
      </div>
      <div class="pay-total-card">
        <span class="pay-total-card__icon pay-total-card__icon--transfer">${icon('account_balance')}</span>
        <span class="pay-total-card__text">
          <span class="pay-total-card__label">Total Uang Transfer</span>
          <strong class="pay-total-card__value${methods.transfer.total < 0 ? ' pay-total-card__value--negative' : ''}">${formatRp(methods.transfer.total)}</strong>
          <span class="pay-total-card__sub">${methods.transfer.count} transaksi</span>
        </span>
      </div>
    </div>
    <p class="sheet-note">${icon('info')}<span>${escapeHtml(note)}</span></p>`);
}

export function openBonSheet(debtors, ctx) {
  const total = debtors.reduce((sum, d) => sum + d.total, 0);
  const rows = debtors.length
    ? `<div class="sheet__list">${debtors
        .map(
          (d) => `<button type="button" class="sheet-option bon-row" data-bon-customer="${escapeHtml(d.customerId)}">
            <span class="sheet-option__text">
              <span class="sheet-option__title">${escapeHtml(d.nama)}</span>
              <span class="sheet-option__sub">${d.bonCount} bon belum lunas</span>
            </span>
            <span class="bon-row__right">
              <strong class="bon-row__amount">${formatRp(d.total)}</strong>
              ${icon('chevron_right')}
            </span>
          </button>`
        )
        .join('')}</div>`
    : `<div class="sheet-empty">Semua bon sudah lunas. Tidak ada pelanggan yang ngebon.</div>`;
  const sheet = openSheet(`<div class="sheet__head">
      <div>
        <h2 class="sheet__title">Bon Belum Lunas</h2>
        <p class="sheet__sub">${debtors.length} warung • total ${formatRp(total)}</p>
      </div>
      <button type="button" class="icon-btn icon-btn--subtle" data-close aria-label="Tutup">${icon('close')}</button>
    </div>
    ${rows}`);
  sheet.dialog.querySelectorAll('[data-bon-customer]').forEach((row) => {
    row.addEventListener('click', () => {
      const id = row.dataset.bonCustomer;
      sheet.close();
      ctx.navigate(`#/pelanggan/${encodeURIComponent(id)}`);
    });
  });
}
