import { state, getProduct, getCustomer, saveCustomer, createSale } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, parseDigits } from '../utils.js';
import { icon, topbarMain, bottomNav, openSheet, toast } from '../ui.js';

let draft = { customerId: null, items: [], paymentMode: 'lunas', paymentMethod: 'cash' };

export function resetJualDraft() {
  draft = { customerId: null, items: [], paymentMode: 'lunas', paymentMethod: 'cash' };
}

function cleanDraft() {
  if (draft.customerId && !getCustomer(draft.customerId)) draft.customerId = null;
  draft.items = draft.items.filter((it) => getProduct(it.productId));
  if (draft.paymentMode !== 'lunas' && draft.paymentMode !== 'bon') draft.paymentMode = 'lunas';
  if (draft.paymentMethod !== 'cash' && draft.paymentMethod !== 'transfer') draft.paymentMethod = 'cash';
}

function totals() {
  const totalQty = draft.items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0);
  const total = draft.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.hargaJual) || 0), 0);
  return { totalQty, total };
}

function setFormError(scope, message) {
  const el = scope.querySelector('.form-error');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
}

export function render(root, ctx) {
  cleanDraft();
  const customer = draft.customerId ? getCustomer(draft.customerId) : null;
  const init = totals();
  let pickSearch = '';

  root.innerHTML = `<div class="screen screen--jual">
    ${topbarMain('Catat Penjualan')}
    <main class="page">
      <button type="button" id="pick-customer" class="card customer-pick">
        <span class="customer-pick__icon">${icon(customer ? 'storefront' : 'person')}</span>
        <span class="customer-pick__text">
          <span class="customer-pick__label">Pilih Pelanggan</span>
          <span class="customer-pick__name${customer ? '' : ' is-placeholder'}">${customer ? escapeHtml(customer.namaWarung) : 'Pilih pelanggan...'}</span>
        </span>
        ${icon('expand_more', 'customer-pick__chevron')}
      </button>

      <section class="section">
        <h2 class="section-title">Tambah Produk Grosir</h2>
        <div class="search-box">${icon('search')}<input id="jual-search" class="search-input" type="search" placeholder="Cari produk (teh, kopi, gula, mie)..." autocomplete="off" aria-label="Cari produk"></div>
        <div id="produk-picks" class="pick-grid"></div>
      </section>

      <section class="section">
        <div class="section-head"><h2 class="section-title">Daftar Belanja (Satuan Utuh)</h2><span class="cart-count" id="cart-count"></span></div>
        <div id="cart-list" class="stack"></div>
      </section>
    </main>

    <section class="checkout card" aria-label="Ringkasan dan pembayaran">
      <div class="checkout__row">
        <div class="checkout__label"><span class="small-label">Grand Total</span><span class="checkout__qty" id="grand-qty">${init.totalQty} unit utuh</span></div>
        <p class="checkout__total" id="grand-total">${formatRp(init.total)}</p>
      </div>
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
      <button type="button" class="btn btn--primary btn--block" id="save-sale">${icon('receipt_long')}<span>Simpan Penjualan</span></button>
    </section>

    ${bottomNav('jual')}
  </div>`;

  const picksEl = root.querySelector('#produk-picks');
  const searchEl = root.querySelector('#jual-search');
  const cartListEl = root.querySelector('#cart-list');
  const cartCountEl = root.querySelector('#cart-count');
  const grandQtyEl = root.querySelector('#grand-qty');
  const grandTotalEl = root.querySelector('#grand-total');
  const payHintEl = root.querySelector('#pay-hint');
  const methodWrapEl = root.querySelector('#method-wrap');
  const saveBtn = root.querySelector('#save-sale');
  let saving = false;

  function drawPicks() {
    const q = pickSearch.trim().toLowerCase();
    const items = state.products.filter((p) => !q || String(p.nama).toLowerCase().includes(q));
    if (state.products.length === 0) {
      picksEl.innerHTML = `<div class="card card--empty">Belum ada produk. <a class="link-btn" href="#/produk/baru">Tambah Produk</a></div>`;
      return;
    }
    if (items.length === 0) {
      picksEl.innerHTML = `<p class="muted-text">Produk tidak ditemukan.</p>`;
      return;
    }
    picksEl.innerHTML = items
      .map((p) => {
        const out = p.stok <= 0;
        return `<button type="button" class="pick-card${out ? ' is-disabled' : ''}" data-add="${p.id}"${out ? ' aria-disabled="true"' : ''}>
          <span class="pick-card__info">
            <span class="pick-card__name">${escapeHtml(p.nama)}</span>
            <span class="pick-card__meta">${escapeHtml(p.satuan)} • ${formatRp(p.hargaJual)}${out ? ' • Habis' : ''}</span>
          </span>
          <span class="pick-card__add">${icon('add_circle')}</span>
        </button>`;
      })
      .join('');
  }

  function cartRowHtml(it) {
    const p = getProduct(it.productId);
    if (!p) return '';
    const qty = Number(it.qty) || 0;
    const price = Number(it.hargaJual) || 0;
    const over = qty > p.stok;
    const unitLower = escapeHtml(String(p.satuan).toLowerCase());
    return `<article class="cart-card${over ? ' is-error' : ''}" data-row="${p.id}">
      <div class="cart-card__top">
        <h3 class="cart-card__name">${escapeHtml(p.nama)}</h3>
        <button type="button" class="icon-btn icon-btn--ghost js-remove" aria-label="Hapus ${escapeHtml(p.nama)}">${icon('delete')}</button>
      </div>
      <div class="cart-card__meta">
        <span class="chip-unit">${escapeHtml(p.satuan)}</span>
        <span class="cart-stock${over ? ' is-error' : ''}">Stok: ${p.stok} ${unitLower}</span>
      </div>
      <div class="cart-grid">
        <div class="field">
          <label class="field__label">Jumlah (${escapeHtml(p.satuan)})</label>
          <div class="stepper${over ? ' is-error' : ''}">
            <button type="button" class="stepper__btn js-minus" aria-label="Kurangi jumlah">${icon('remove')}</button>
            <input class="stepper__input js-qty" type="text" inputmode="numeric" value="${qty}" aria-label="Jumlah ${escapeHtml(p.nama)}">
            <button type="button" class="stepper__btn js-plus" aria-label="Tambah jumlah">${icon('add')}</button>
          </div>
        </div>
        <div class="field">
          <label class="field__label">Harga / ${escapeHtml(p.satuan)} (Rp)</label>
          <div class="input-wrap"><span class="input-prefix">Rp</span><input class="input input--price js-price" type="text" inputmode="numeric" value="${price}" aria-label="Harga ${escapeHtml(p.nama)}"></div>
        </div>
      </div>
      <p class="cart-error"${over ? '' : ' hidden'}>${icon('error')}<span>Stok tidak cukup (tersedia ${p.stok} ${unitLower})</span></p>
      <div class="cart-card__subtotal"><span class="small-label">Subtotal</span><span class="cart-subtotal">${formatRp(qty * price)}</span></div>
    </article>`;
  }

  function renderCart() {
    if (!draft.items.length) {
      cartListEl.innerHTML = `<div class="cart-empty">${icon('shopping_basket')}<span>Belum ada barang. Pilih produk di atas.</span></div>`;
    } else {
      cartListEl.innerHTML = draft.items.map(cartRowHtml).join('');
    }
    updateTotals();
  }

  function updateTotals() {
    const t = totals();
    cartCountEl.textContent = `${draft.items.length} barang`;
    grandQtyEl.textContent = `${t.totalQty} unit utuh`;
    grandTotalEl.textContent = formatRp(t.total);
  }

  function patchRow(row, it, p) {
    const qty = Number(it.qty) || 0;
    const price = Number(it.hargaJual) || 0;
    const over = qty > p.stok;
    const unitLower = String(p.satuan).toLowerCase();
    row.classList.toggle('is-error', over);
    const stockEl = row.querySelector('.cart-stock');
    if (stockEl) stockEl.classList.toggle('is-error', over);
    const stepper = row.querySelector('.stepper');
    if (stepper) stepper.classList.toggle('is-error', over);
    const errEl = row.querySelector('.cart-error');
    if (errEl) {
      errEl.hidden = !over;
      const span = errEl.querySelector('span');
      if (span) span.textContent = `Stok tidak cukup (tersedia ${p.stok} ${unitLower})`;
    }
    const subEl = row.querySelector('.cart-subtotal');
    if (subEl) subEl.textContent = formatRp(qty * price);
  }

  function openCustomerSheet() {
    const sheet = openSheet(`<div class="sheet__head">
        <h2 class="sheet__title">Pilih Pelanggan</h2>
        <button type="button" class="icon-btn icon-btn--subtle" data-close aria-label="Tutup">${icon('close')}</button>
      </div>
      <div id="cs-body"></div>`);
    const body = sheet.dialog.querySelector('#cs-body');

    const showList = () => {
      const sorted = [...state.customers].sort((a, b) => String(a.namaWarung).localeCompare(String(b.namaWarung), 'id'));
      body.innerHTML = `
        ${sorted.length > 5 ? `<div class="search-box search-box--sm">${icon('search')}<input id="cs-search" class="search-input" type="search" placeholder="Cari pelanggan..." autocomplete="off"></div>` : ''}
        <div id="cs-list" class="sheet__list"></div>
        <button type="button" class="btn btn--outline btn--block" id="cs-add">${icon('person_add')}<span>Tambah Pelanggan</span></button>`;
      const listEl = body.querySelector('#cs-list');
      const searchEl = body.querySelector('#cs-search');

      const drawList = () => {
        const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
        const qDigits = q.replace(/\D/g, '');
        const filtered = sorted.filter((c) => {
          if (!q) return true;
          if (String(c.namaWarung).toLowerCase().includes(q)) return true;
          if (String(c.namaPemilik || '').toLowerCase().includes(q)) return true;
          if (qDigits && String(c.noWa || '').replace(/\D/g, '').includes(qDigits)) return true;
          return false;
        });
        if (!sorted.length) {
          listEl.innerHTML = `<div class="sheet-empty">Belum ada pelanggan. Tambahkan dulu warung/toko langganan.</div>`;
          return;
        }
        if (!filtered.length) {
          listEl.innerHTML = `<div class="sheet-empty">Pelanggan tidak ditemukan.</div>`;
          return;
        }
        listEl.innerHTML = filtered
          .map((c) => {
            const debt = logic.customerDebt(state.sales, c.id);
            const active = draft.customerId === c.id;
            const sub = `${c.noWa || 'Belum ada nomor HP'} • ${debt > 0 ? `Bon ${formatRp(debt)}` : 'Lunas'}`;
            return `<button type="button" class="sheet-option${active ? ' is-active' : ''}" data-customer="${c.id}">
              <span class="sheet-option__text">
                <span class="sheet-option__title">${escapeHtml(c.namaWarung)}</span>
                <span class="sheet-option__sub">${escapeHtml(sub)}</span>
              </span>
              ${active ? icon('check') : ''}
            </button>`;
          })
          .join('');
      };

      if (searchEl) searchEl.addEventListener('input', drawList);
      listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-customer]');
        if (!btn) return;
        draft.customerId = btn.dataset.customer;
        sheet.close();
        ctx.refresh();
      });
      body.querySelector('#cs-add').addEventListener('click', showQuickAdd);
      drawList();
    };

    const showQuickAdd = () => {
      body.innerHTML = `<form id="cs-form" class="form-card form-card--plain" novalidate>
        <div class="field">
          <label class="field__label" for="cs-nama">Nama Warung / Toko</label>
          <input id="cs-nama" class="input" type="text" placeholder="Contoh: Warung Bu Sri" autocomplete="off">
        </div>
        <div class="field">
          <label class="field__label" for="cs-wa">Nomor WhatsApp (opsional)</label>
          <input id="cs-wa" class="input" type="tel" inputmode="tel" placeholder="0812xxxxxxx" autocomplete="off">
        </div>
        <p class="form-error" hidden></p>
        <button type="submit" class="btn btn--primary btn--block">${icon('save')}<span>Simpan Pelanggan</span></button>
        <button type="button" class="btn btn--ghost btn--block" id="cs-cancel">Kembali</button>
      </form>`;
      const namaEl = body.querySelector('#cs-nama');
      namaEl.focus();
      body.querySelector('#cs-cancel').addEventListener('click', showList);
      body.querySelector('#cs-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const nama = namaEl.value.trim();
        if (!nama) {
          setFormError(body, 'Nama warung/toko wajib diisi.');
          namaEl.focus();
          return;
        }
        try {
          const created = await saveCustomer({ namaWarung: nama, noWa: body.querySelector('#cs-wa').value });
          draft.customerId = created.id;
          sheet.close();
          toast('Pelanggan ditambahkan.');
          ctx.refresh();
        } catch (err) {
          setFormError(body, err.message || 'Gagal menyimpan pelanggan.');
        }
      });
    };

    showList();
  }

  root.querySelector('#pick-customer').addEventListener('click', openCustomerSheet);

  searchEl.addEventListener('input', () => {
    pickSearch = searchEl.value;
    drawPicks();
  });

  picksEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const id = btn.dataset.add;
    const p = getProduct(id);
    if (!p) return;
    if (p.stok <= 0) {
      toast(`Stok ${p.nama} habis.`);
      return;
    }
    const it = draft.items.find((x) => x.productId === id);
    if (it) {
      if ((Number(it.qty) || 0) + 1 > p.stok) {
        toast(`Stok ${p.nama} tidak cukup (tersedia ${p.stok} ${p.satuan}).`);
        return;
      }
      it.qty = (Number(it.qty) || 0) + 1;
    } else {
      draft.items.push({ productId: id, qty: 1, hargaJual: Math.round(Number(p.hargaJual) || 0) });
    }
    renderCart();
  });

  cartListEl.addEventListener('click', (e) => {
    const row = e.target.closest('[data-row]');
    if (!row) return;
    const id = row.dataset.row;
    const it = draft.items.find((x) => x.productId === id);
    const p = getProduct(id);
    if (!it || !p) return;
    if (e.target.closest('.js-remove')) {
      draft.items = draft.items.filter((x) => x.productId !== id);
      renderCart();
      return;
    }
    if (e.target.closest('.js-minus')) {
      it.qty = Math.max(1, (Number(it.qty) || 1) - 1);
      renderCart();
      return;
    }
    if (e.target.closest('.js-plus')) {
      const next = (Number(it.qty) || 0) + 1;
      if (next > p.stok) {
        toast(`Stok ${p.nama} tidak cukup (tersedia ${p.stok} ${p.satuan}).`);
        return;
      }
      it.qty = next;
      renderCart();
    }
  });

  cartListEl.addEventListener('input', (e) => {
    const row = e.target.closest('[data-row]');
    if (!row) return;
    const id = row.dataset.row;
    const it = draft.items.find((x) => x.productId === id);
    const p = getProduct(id);
    if (!it || !p) return;
    if (e.target.classList.contains('js-qty')) {
      const digits = parseDigits(e.target.value);
      if (digits === '') {
        e.target.value = '';
        it.qty = 0;
      } else {
        const clean = digits.replace(/^0+(?=\d)/, '');
        e.target.value = clean;
        it.qty = parseInt(clean, 10) || 0;
      }
      patchRow(row, it, p);
      updateTotals();
    } else if (e.target.classList.contains('js-price')) {
      const digits = parseDigits(e.target.value);
      e.target.value = digits;
      it.hargaJual = digits ? parseInt(digits, 10) : 0;
      patchRow(row, it, p);
      updateTotals();
    }
  });

  cartListEl.addEventListener('focusout', (e) => {
    const target = e.target;
    if (!target.classList) return;
    const row = target.closest('[data-row]');
    if (!row) return;
    const id = row.dataset.row;
    const it = draft.items.find((x) => x.productId === id);
    const p = getProduct(id);
    if (!it || !p) return;
    if (target.classList.contains('js-qty')) {
      if (!Number.isInteger(it.qty) || it.qty < 1) {
        it.qty = 1;
        target.value = '1';
        patchRow(row, it, p);
        updateTotals();
      }
    } else if (target.classList.contains('js-price')) {
      if (target.value.trim() === '') {
        target.value = '0';
        it.hargaJual = 0;
        patchRow(row, it, p);
        updateTotals();
      }
    }
  });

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
      if (methodWrapEl) methodWrapEl.hidden = draft.paymentMode !== 'lunas';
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
    const currentCustomer = draft.customerId ? getCustomer(draft.customerId) : null;
    if (!currentCustomer) {
      toast('Pilih pelanggan terlebih dahulu.');
      openCustomerSheet();
      return;
    }
    if (!draft.items.length) {
      toast('Belum ada produk di daftar belanja.');
      return;
    }
    const check = logic.validateSale({ customerId: draft.customerId, items: draft.items, products: state.products });
    if (!check.ok) {
      toast(check.errors[0] || 'Data penjualan belum lengkap.');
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
      toast(err.message || 'Gagal menyimpan penjualan.');
      saving = false;
      saveBtn.disabled = false;
    }
  });

  drawPicks();
  renderCart();
}
