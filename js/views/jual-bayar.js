import { state, getProduct, getCustomer, createSale } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp } from '../utils.js';
import { icon, topbarSub, emptyState, toast } from '../ui.js';
import { getJualDraft, resetJualDraft } from './jual.js';

export function render(root, ctx) {
  const draft = getJualDraft();
  const customer = draft.customerId ? getCustomer(draft.customerId) : null;

  if (!customer || !draft.items.length) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Pembayaran', back: '#/jual' })}
      <main class="page">${emptyState({
        iconName: 'shopping_basket',
        title: 'Belum ada transaksi',
        text: 'Pilih pelanggan dan produk terlebih dahulu di halaman Catat Penjualan.',
        actionHtml: `<a class="btn btn--primary" href="#/jual">${icon('arrow_back')} Kembali ke Jual</a>`,
      })}</main>
    </div>`;
    return;
  }

  const totalQty = draft.items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const total = draft.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.hargaJual) || 0), 0);

  const itemsHtml = draft.items
    .map((it) => {
      const p = getProduct(it.productId);
      if (!p) return '';
      const qty = Number(it.qty) || 0;
      const price = Number(it.hargaJual) || 0;
      return `<div class="item-row">
        <div class="item-row__main">
          <span class="item-row__name">${escapeHtml(p.nama)}</span>
          <span class="item-row__meta">${qty} ${escapeHtml(p.satuan)} × ${formatRp(price)}</span>
        </div>
        <strong class="item-row__subtotal">${formatRp(qty * price)}</strong>
      </div>`;
    })
    .join('');

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Pembayaran', back: '#/jual' })}
    <main class="page">
      <section class="card detail-card">
        <div class="detail-head">
          <div>
            <span class="small-label">Pelanggan</span>
            <h2 class="detail-head__name">${escapeHtml(customer.namaWarung)}</h2>
            <p class="detail-head__date">${draft.items.length} barang • ${totalQty} unit utuh</p>
          </div>
        </div>
        <div class="detail-items">${itemsHtml || '<p class="muted-text">Tidak ada item.</p>'}</div>
        <div class="detail-totals">
          <div class="kv-row"><span class="kv-label">Grand Total</span><span class="kv-value kv-value--lg">${formatRp(total)}</span></div>
        </div>
      </section>

      <section class="card form-card" aria-label="Pembayaran">
        <div class="payment">
          <span class="field__label">Cara Bayar</span>
          <div class="segmented" role="radiogroup" aria-label="Pilih cara bayar">
            <button type="button" role="radio" data-pay="lunas" aria-checked="${draft.paymentMode === 'lunas'}" class="segment segment--lunas${draft.paymentMode === 'lunas' ? ' is-active' : ''}">${icon('check_circle')}<span>Lunas</span></button>
            <button type="button" role="radio" data-pay="bon" aria-checked="${draft.paymentMode === 'bon'}" class="segment segment--bon${draft.paymentMode === 'bon' ? ' is-active' : ''}">${icon('schedule')}<span>Bon</span></button>
          </div>
          <p class="payment__hint" id="pay-hint">${draft.paymentMode === 'lunas' ? 'Pembayaran diterima penuh sekarang' : 'Dicatat sebagai Piutang (Bon) untuk ditagih nanti'}</p>
        </div>
        <div class="payment" id="method-wrap"${draft.paymentMode === 'bon' ? ' hidden' : ''}>
          <span class="field__label">Metode Pembayaran</span>
          <div class="segmented" role="radiogroup" aria-label="Pilih metode pembayaran">
            <button type="button" role="radio" data-method="cash" aria-checked="${draft.paymentMethod === 'cash'}" class="segment${draft.paymentMethod === 'cash' ? ' is-active' : ''}">${icon('payments')}<span>Cash</span></button>
            <button type="button" role="radio" data-method="transfer" aria-checked="${draft.paymentMethod === 'transfer'}" class="segment${draft.paymentMethod === 'transfer' ? ' is-active' : ''}">${icon('account_balance')}<span>Transfer</span></button>
          </div>
        </div>
        <p class="form-error" id="checkout-error" hidden></p>
        <button type="button" class="btn btn--primary btn--block" id="save-sale">${icon('receipt_long')}<span>Simpan Penjualan</span></button>
      </section>
    </main>
  </div>`;

  const payHintEl = root.querySelector('#pay-hint');
  const methodWrapEl = root.querySelector('#method-wrap');
  const saveBtn = root.querySelector('#save-sale');
  const errEl = root.querySelector('#checkout-error');
  let saving = false;

  root.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.paymentMode = btn.dataset.pay;
      root.querySelectorAll('[data-pay]').forEach((b) => {
        const on = b.dataset.pay === draft.paymentMode;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
      payHintEl.textContent =
        draft.paymentMode === 'lunas'
          ? 'Pembayaran diterima penuh sekarang'
          : 'Dicatat sebagai Piutang (Bon) untuk ditagih nanti';
      methodWrapEl.hidden = draft.paymentMode !== 'lunas';
    });
  });

  root.querySelectorAll('[data-method]').forEach((btn) => {
    btn.addEventListener('click', () => {
      draft.paymentMethod = btn.dataset.method;
      root.querySelectorAll('[data-method]').forEach((b) => {
        const on = b.dataset.method === draft.paymentMethod;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
    });
  });

  saveBtn.addEventListener('click', async () => {
    if (saving) return;
    errEl.hidden = true;
    const check = logic.validateSale({ customerId: draft.customerId, items: draft.items, products: state.products });
    if (!check.ok) {
      errEl.textContent = check.errors[0] || 'Data penjualan belum lengkap.';
      errEl.hidden = false;
      toast(errEl.textContent);
      return;
    }
    saving = true;
    saveBtn.disabled = true;
    try {
      const sale = await createSale({
        customerId: draft.customerId,
        items: draft.items.map((it) => ({
          productId: it.productId,
          qty: Number(it.qty),
          hargaJual: Number(it.hargaJual),
        })),
        status: draft.paymentMode,
        metode: draft.paymentMode === 'lunas' ? draft.paymentMethod : '',
        tanggal: new Date().toISOString(),
      });
      resetJualDraft();
      ctx.navigate(`#/jual/sukses/${sale.id}`);
    } catch (err) {
      errEl.textContent = err.message || 'Gagal menyimpan penjualan.';
      errEl.hidden = false;
      toast(errEl.textContent);
      saving = false;
      saveBtn.disabled = false;
    }
  });
}
