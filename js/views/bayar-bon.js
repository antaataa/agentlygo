import { state, getCustomer, recordPayment } from '../store.js';
import * as logic from '../logic.js';
import { escapeHtml, formatRp, parseDigits, digitsToInt, formatDateInput, dateInputToIso } from '../utils.js';
import { icon, topbarSub, emptyState, toast } from '../ui.js';

export function render(root, ctx) {
  const customer = getCustomer(ctx.params.id);
  const backHref = customer ? `#/pelanggan/${customer.id}` : '#/pelanggan';
  if (!customer) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Bayar Bon', back: backHref })}
      <main class="page">${emptyState({
        iconName: 'person_off',
        title: 'Pelanggan tidak ditemukan',
        text: 'Data pelanggan tidak tersedia.',
        actionHtml: '<a class="btn btn--primary" href="#/pelanggan">Kembali ke Pelanggan</a>',
      })}</main>
    </div>`;
    return;
  }

  const debt = logic.customerDebt(state.sales, customer.id);
  const activeBon = logic.activeBonCount(state.sales, customer.id);
  if (debt <= 0) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Bayar Bon', back: backHref })}
      <main class="page">${emptyState({
        iconName: 'task_alt',
        title: 'Tidak ada piutang',
        text: `${customer.namaWarung} tidak memiliki bon yang belum dibayar.`,
        actionHtml: `<a class="btn btn--primary" href="${backHref}">Kembali ke Pelanggan</a>`,
      })}</main>
    </div>`;
    return;
  }

  const todayInput = formatDateInput(new Date());

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Bayar Bon', back: backHref })}
    <main class="page">
      <section class="card debt-hero">
        <div class="debt-hero__row">
          <span class="small-label">Pelanggan</span>
          <strong class="debt-hero__name">${escapeHtml(customer.namaWarung)}</strong>
        </div>
        <div class="debt-hero__row debt-hero__row--big">
          <span class="small-label">Total Piutang</span>
          <p class="debt-hero__amount">${formatRp(debt)}</p>
        </div>
        <span class="debt-hero__chip">${activeBon} Bon Aktif</span>
      </section>

      <form id="pay-form" class="card form-card" novalidate>
        <div class="field">
          <label class="field__label" for="pay-amount">Nominal Bayar (Rp)</label>
          <div class="input-wrap input-wrap--lg"><span class="input-prefix">Rp</span><input id="pay-amount" class="input input--lg" type="text" inputmode="numeric" placeholder="0" autocomplete="off" aria-label="Nominal bayar"></div>
          <div class="quick-chips">
            <button type="button" class="quick-chip" data-fill="100000">Rp100.000</button>
            <button type="button" class="quick-chip" data-fill="200000">Rp200.000</button>
            <button type="button" class="quick-chip quick-chip--primary" data-fill="lunas">Lunas</button>
          </div>
        </div>

        <div class="pay-preview" id="pay-preview">
          <div class="pay-preview__row"><span class="small-label">Sisa Setelah Bayar</span><strong class="pay-preview__sisa" id="pay-sisa">${formatRp(debt)}</strong></div>
          <p class="pay-preview__note" id="pay-note">Masukkan nominal pembayaran.</p>
        </div>

        <div class="field">
          <span class="field__label">Metode Pembayaran</span>
          <div class="segmented" role="radiogroup" aria-label="Pilih metode pembayaran">
            <button type="button" role="radio" data-method="cash" aria-checked="true" class="segment is-active">${icon('payments')}<span>Cash</span></button>
            <button type="button" role="radio" data-method="transfer" aria-checked="false" class="segment">${icon('account_balance')}<span>Transfer</span></button>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="pay-date">Tanggal Bayar</label>
          <input id="pay-date" class="input" type="date" value="${todayInput}" max="${todayInput}">
        </div>
        <div class="field">
          <label class="field__label" for="pay-memo">Catatan (opsional)</label>
          <input id="pay-memo" class="input" type="text" placeholder="Contoh: bayar transfer BCA" autocomplete="off">
        </div>
      </form>

      <div class="banner">${icon('info')}<span>Pembayaran dialokasikan otomatis ke bon tertua lebih dulu (FIFO).</span></div>

      <p class="form-error" id="pay-error" hidden></p>
      <button type="button" class="btn btn--primary btn--block" id="pay-submit">${icon('payments')}<span>Catat Pembayaran</span></button>
    </main>
  </div>`;

  const amountEl = root.querySelector('#pay-amount');
  const sisaEl = root.querySelector('#pay-sisa');
  const noteEl = root.querySelector('#pay-note');
  const previewEl = root.querySelector('#pay-preview');
  const dateEl = root.querySelector('#pay-date');
  const memoEl = root.querySelector('#pay-memo');
  const errEl = root.querySelector('#pay-error');
  const submitBtn = root.querySelector('#pay-submit');
  let payMethod = 'cash';

  root.querySelectorAll('[data-method]').forEach((btn) => {
    btn.addEventListener('click', () => {
      payMethod = btn.dataset.method;
      root.querySelectorAll('[data-method]').forEach((b) => {
        const on = b.dataset.method === payMethod;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
    });
  });

  function currentAmount() {
    return digitsToInt(amountEl.value);
  }

  function updatePreview() {
    const amount = currentAmount();
    sisaEl.textContent = formatRp(Math.max(0, debt - amount));
    previewEl.classList.remove('is-lunas', 'is-over');
    if (amount <= 0) {
      noteEl.textContent = 'Masukkan nominal pembayaran.';
    } else if (amount > debt) {
      previewEl.classList.add('is-over');
      noteEl.textContent = `Nominal melebihi total piutang (${formatRp(debt)}).`;
    } else if (amount === debt) {
      previewEl.classList.add('is-lunas');
      noteEl.textContent = 'Piutang lunas setelah pembayaran ini.';
    } else {
      noteEl.textContent = `Masih ada sisa bon ${formatRp(debt - amount)}.`;
    }
  }

  amountEl.addEventListener('input', () => {
    amountEl.value = parseDigits(amountEl.value);
    errEl.hidden = true;
    updatePreview();
  });

  root.querySelectorAll('[data-fill]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const fill = chip.dataset.fill;
      amountEl.value = fill === 'lunas' ? String(debt) : String(fill);
      errEl.hidden = true;
      updatePreview();
    });
  });

  submitBtn.addEventListener('click', async () => {
    errEl.hidden = true;
    const amount = currentAmount();
    if (amount <= 0) {
      errEl.textContent = 'Nominal bayar harus lebih dari 0.';
      errEl.hidden = false;
      amountEl.focus();
      return;
    }
    if (amount > debt) {
      errEl.textContent = `Nominal melebihi total piutang (${formatRp(debt)}).`;
      errEl.hidden = false;
      amountEl.focus();
      return;
    }
    const dateVal = dateEl.value;
    if (!dateVal) {
      errEl.textContent = 'Tanggal bayar wajib diisi.';
      errEl.hidden = false;
      dateEl.focus();
      return;
    }
    if (dateVal > todayInput) {
      errEl.textContent = 'Tanggal bayar tidak boleh di masa depan.';
      errEl.hidden = false;
      dateEl.focus();
      return;
    }
    submitBtn.disabled = true;
    try {
      await recordPayment({
        customerId: customer.id,
        jumlah: amount,
        tanggal: dateInputToIso(dateVal),
        catatan: memoEl.value.trim(),
        metode: payMethod,
      });
      toast(`Pembayaran ${formatRp(amount)} dicatat.`);
      ctx.navigate(`#/pelanggan/${customer.id}`);
    } catch (err) {
      errEl.textContent = err.message || 'Gagal mencatat pembayaran.';
      errEl.hidden = false;
      submitBtn.disabled = false;
    }
  });

  updatePreview();
}
