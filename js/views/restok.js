import { state, restock } from '../store.js';
import { cashBalances, payMethodLabel } from '../logic.js';
import { escapeHtml, formatRp, digitsToInt, parseDigits } from '../utils.js';
import { icon, topbarSub, emptyState, toast } from '../ui.js';

export function render(root, ctx) {
  const preselectId = ctx.query.get('product');

  if (state.products.length === 0) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Restok dari Grosir', back: '#/produk' })}
      <main class="page">
        ${emptyState({
          iconName: 'inventory_2',
          title: 'Belum ada produk',
          text: 'Tambahkan produk terlebih dahulu sebelum mencatat restok.',
          actionHtml: `<a class="btn btn--primary" href="#/produk/baru">${icon('add')} Tambah Produk</a>`,
        })}
      </main>
    </div>`;
    return;
  }

  let productId = state.products.some((p) => p.id === preselectId) ? preselectId : state.products[0].id;
  const lastPurchase = state.purchases[0];
  const supplierDefault = lastPurchase ? lastPurchase.supplier : '';
  const balances = cashBalances({ sales: state.sales, payments: state.payments, purchases: state.purchases });

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Restok dari Grosir', back: '#/produk' })}
    <main class="page">
      <div class="banner">${icon('verified')}<span>Restok selalu lunas ke grosir</span></div>
      <form id="restok-form" class="card form-card" novalidate>
        <div class="field">
          <label class="field__label" for="rs-supplier">Supplier</label>
          <input id="rs-supplier" class="input" type="text" value="${escapeHtml(supplierDefault)}" placeholder="Contoh: Grosir Sumber Rezeki" autocomplete="off">
        </div>
        <div class="field">
          <label class="field__label" for="rs-product">Pilih Produk</label>
          <div class="select-wrap">
            <select id="rs-product" class="input">
              ${state.products.map((p) => `<option value="${p.id}"${p.id === productId ? ' selected' : ''}>${escapeHtml(p.nama)} (Stok: ${p.stok} ${escapeHtml(p.satuan)})</option>`).join('')}
            </select>
            ${icon('expand_more', 'select-wrap__icon')}
          </div>
        </div>
        <div class="field">
          <div class="field__row"><label class="field__label" for="rs-qty">Jumlah (<span id="rs-unit-qty"></span>)</label><span class="field__hint">Satuan utuh</span></div>
          <div class="stepper">
            <button type="button" class="stepper__btn" id="rs-qty-minus" aria-label="Kurangi jumlah">${icon('remove')}</button>
            <input id="rs-qty" class="stepper__input" type="text" inputmode="numeric" value="1" aria-label="Jumlah restok">
            <button type="button" class="stepper__btn" id="rs-qty-plus" aria-label="Tambah jumlah">${icon('add')}</button>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="rs-modal">Harga Modal per <span id="rs-unit-modal"></span> (Rp)</label>
          <div class="input-wrap"><span class="input-prefix">Rp</span><input id="rs-modal" class="input" type="text" inputmode="numeric" placeholder="0" autocomplete="off"></div>
        </div>
        <div class="field">
          <span class="field__label">Metode Pembayaran</span>
          <div class="segmented" role="radiogroup" aria-label="Pilih metode pembayaran">
            <button type="button" role="radio" data-method="cash" aria-checked="true" class="segment is-active">${icon('payments')}<span>Cash</span></button>
            <button type="button" role="radio" data-method="transfer" aria-checked="false" class="segment">${icon('account_balance')}<span>Transfer</span></button>
          </div>
        </div>
        <p class="saldo-hint" id="rs-saldo-hint"></p>
        <div class="total-box">
          <div class="total-box__left"><span class="total-box__label">Total Bayar</span><span class="total-box__formula" id="rs-formula"></span></div>
          <strong class="total-box__value" id="rs-total">${formatRp(0)}</strong>
        </div>
        <p class="form-error" id="rs-error" hidden></p>
        <button type="submit" class="btn btn--primary btn--block">${icon('check_circle')}<span>Simpan Restok</span></button>
      </form>
    </main>
  </div>`;

  const supplierEl = root.querySelector('#rs-supplier');
  const productEl = root.querySelector('#rs-product');
  const qtyEl = root.querySelector('#rs-qty');
  const modalEl = root.querySelector('#rs-modal');
  const errEl = root.querySelector('#rs-error');
  const formulaEl = root.querySelector('#rs-formula');
  const totalEl = root.querySelector('#rs-total');
  const saldoHintEl = root.querySelector('#rs-saldo-hint');
  let payMethod = 'cash';

  function updateSaldoHint() {
    const current = balances[payMethod] ?? 0;
    const total = digitsToInt(qtyEl.value) * digitsToInt(modalEl.value);
    const after = current - total;
    saldoHintEl.innerHTML = `Saldo ${payMethodLabel(payMethod)} saat ini ${formatRp(current)} • sisa setelah restok <strong class="${after < 0 ? 'is-negative' : ''}">${formatRp(after)}</strong>`;
  }

  root.querySelectorAll('[data-method]').forEach((btn) => {
    btn.addEventListener('click', () => {
      payMethod = btn.dataset.method;
      root.querySelectorAll('[data-method]').forEach((b) => {
        const on = b.dataset.method === payMethod;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
      updateSaldoHint();
    });
  });

  function getProduct() {
    return state.products.find((p) => p.id === productId) || state.products[0];
  }

  function updateProductUI(prefillModal) {
    const p = getProduct();
    if (!p) return;
    root.querySelector('#rs-unit-qty').textContent = p.satuan;
    root.querySelector('#rs-unit-modal').textContent = p.satuan;
    if (prefillModal) modalEl.value = p.hargaModal ? String(Math.round(p.hargaModal)) : '';
    updateTotal();
  }

  function updateTotal() {
    const p = getProduct();
    const qty = digitsToInt(qtyEl.value);
    const modal = digitsToInt(modalEl.value);
    formulaEl.textContent = p ? `${qty} ${p.satuan} × ${formatRp(modal)}` : '';
    totalEl.textContent = formatRp(qty * modal);
    updateSaldoHint();
  }

  productEl.addEventListener('change', () => {
    productId = productEl.value;
    updateProductUI(true);
  });
  qtyEl.addEventListener('input', () => {
    qtyEl.value = parseDigits(qtyEl.value);
    updateTotal();
  });
  qtyEl.addEventListener('blur', () => {
    const q = digitsToInt(qtyEl.value);
    if (q < 1) qtyEl.value = '1';
    updateTotal();
  });
  modalEl.addEventListener('input', () => {
    modalEl.value = parseDigits(modalEl.value);
    updateTotal();
  });
  root.querySelector('#rs-qty-minus').addEventListener('click', () => {
    qtyEl.value = String(Math.max(1, digitsToInt(qtyEl.value) - 1));
    updateTotal();
  });
  root.querySelector('#rs-qty-plus').addEventListener('click', () => {
    qtyEl.value = String(digitsToInt(qtyEl.value) + 1);
    updateTotal();
  });

  const p0 = getProduct();
  modalEl.value = p0 && p0.hargaModal ? String(Math.round(p0.hargaModal)) : '';
  updateProductUI(false);

  root.querySelector('#restok-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const supplier = supplierEl.value.trim();
    if (!supplier) {
      errEl.textContent = 'Supplier wajib diisi.';
      errEl.hidden = false;
      supplierEl.focus();
      return;
    }
    if (modalEl.value.trim() === '') {
      errEl.textContent = 'Harga modal wajib diisi.';
      errEl.hidden = false;
      modalEl.focus();
      return;
    }
    const qty = digitsToInt(qtyEl.value);
    if (qty < 1) {
      errEl.textContent = 'Jumlah restok minimal 1 satuan utuh.';
      errEl.hidden = false;
      qtyEl.focus();
      return;
    }
    const modal = digitsToInt(modalEl.value);
    try {
      const purchase = await restock({ supplier, productId: getProduct().id, qty, hargaModal: modal, tanggal: new Date().toISOString(), metode: payMethod });
      toast('Restok tersimpan.');
      ctx.navigate(`#/restok/sukses/${purchase.id}`);
    } catch (err) {
      errEl.textContent = err.message || 'Gagal menyimpan restok.';
      errEl.hidden = false;
    }
  });
}
