import { getProduct, saveProduct, deleteProduct } from '../store.js';
import { escapeHtml, digitsToInt, parseDigits } from '../utils.js';
import { icon, topbarSub, confirmDialog, toast } from '../ui.js';

const UNITS = ['Kardus', 'Dus', 'Pack', 'Bal', 'Kotak'];

export function render(root, ctx) {
  const id = ctx.params.id || null;
  const existing = id ? getProduct(id) : null;
  if (id && !existing) {
    root.innerHTML = `<div class="screen screen--sub">
      ${topbarSub({ title: 'Edit Produk', back: '#/produk' })}
      <main class="page"><div class="card card--empty">Produk tidak ditemukan.</div></main>
    </div>`;
    return;
  }
  const isEdit = !!existing;
  const data = existing
    ? { ...existing }
    : { nama: '', satuan: 'Kardus', hargaModal: 0, hargaJual: 0, stok: 0, stokMin: 0 };
  const units = UNITS.includes(data.satuan) ? UNITS : [data.satuan, ...UNITS];
  const satuan = data.satuan || 'Kardus';

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: isEdit ? 'Edit Produk' : 'Tambah Produk', back: '#/produk' })}
    <main class="page">
      <div class="banner">${icon('info')}<span>Jumlah selalu dalam <strong>satuan utuh</strong> sesuai pembelian grosir. Tidak ada penjualan eceran atau angka desimal.</span></div>
      <form id="product-form" class="card form-card" novalidate>
        <div class="field">
          <label class="field__label" for="pf-nama">Nama Produk</label>
          <input id="pf-nama" class="input" type="text" value="${escapeHtml(data.nama)}" placeholder="Contoh: Teh Kotak Sosro 250ml" autocomplete="off">
        </div>
        <div class="field">
          <label class="field__label" for="pf-satuan">Satuan</label>
          <div class="select-wrap">
            <select id="pf-satuan" class="input">${units.map((u) => `<option value="${escapeHtml(u)}"${u === satuan ? ' selected' : ''}>${escapeHtml(u)}</option>`).join('')}</select>
            ${icon('expand_more', 'select-wrap__icon')}
          </div>
          <p class="field__hint">Pilih satuan utuh saat kulakan dan jual</p>
        </div>
        <div class="field">
          <label class="field__label" for="pf-modal">Harga Modal per unit (Rp)</label>
          <div class="input-wrap"><span class="input-prefix">Rp</span><input id="pf-modal" class="input js-digits" type="text" inputmode="numeric" value="${data.hargaModal ? Math.round(data.hargaModal) : ''}" placeholder="0" autocomplete="off"></div>
        </div>
        <div class="field">
          <label class="field__label" for="pf-jual">Harga Jual per unit (Rp)</label>
          <div class="input-wrap"><span class="input-prefix">Rp</span><input id="pf-jual" class="input js-digits" type="text" inputmode="numeric" value="${data.hargaJual ? Math.round(data.hargaJual) : ''}" placeholder="0" autocomplete="off"></div>
        </div>
        <div class="field">
          <div class="field__row"><label class="field__label" for="pf-stok">Stok (<span id="pf-unit-stok">${escapeHtml(satuan)}</span>)</label><span class="field__hint">Angka bulat, tanpa desimal</span></div>
          <div class="stepper">
            <button type="button" class="stepper__btn" id="pf-stok-minus" aria-label="Kurangi stok">${icon('remove')}</button>
            <input id="pf-stok" class="stepper__input" type="text" inputmode="numeric" value="${data.stok}" aria-label="Stok">
            <button type="button" class="stepper__btn" id="pf-stok-plus" aria-label="Tambah stok">${icon('add')}</button>
          </div>
        </div>
        <div class="field">
          <label class="field__label" for="pf-min">Stok Minimum (<span id="pf-unit-min">${escapeHtml(satuan)}</span>)</label>
          <input id="pf-min" class="input js-digits" type="text" inputmode="numeric" value="${data.stokMin}" autocomplete="off">
          <p class="field__hint">Tanda MENIPIS muncul jika stok mencapai batas ini</p>
        </div>
        <p class="form-error" id="pf-error" hidden></p>
        <button class="btn btn--primary btn--block" type="submit">${icon('save')}<span>Simpan Produk</span></button>
      </form>
      ${isEdit ? `<button class="btn btn--danger-outline btn--block" type="button" id="pf-delete">${icon('delete')}<span>Hapus Produk</span></button>` : ''}
    </main>
  </div>`;

  const namaEl = root.querySelector('#pf-nama');
  const satuanEl = root.querySelector('#pf-satuan');
  const modalEl = root.querySelector('#pf-modal');
  const jualEl = root.querySelector('#pf-jual');
  const stokEl = root.querySelector('#pf-stok');
  const minEl = root.querySelector('#pf-min');
  const errEl = root.querySelector('#pf-error');

  function showError(message, focusEl) {
    errEl.textContent = message;
    errEl.hidden = false;
    if (focusEl) focusEl.focus();
  }

  root.querySelectorAll('.js-digits').forEach((el) => {
    el.addEventListener('input', () => {
      el.value = parseDigits(el.value);
    });
  });
  stokEl.addEventListener('input', () => {
    stokEl.value = parseDigits(stokEl.value);
  });
  satuanEl.addEventListener('change', () => {
    root.querySelector('#pf-unit-stok').textContent = satuanEl.value;
    root.querySelector('#pf-unit-min').textContent = satuanEl.value;
  });
  root.querySelector('#pf-stok-minus').addEventListener('click', () => {
    const cur = digitsToInt(stokEl.value);
    stokEl.value = String(Math.max(0, cur - 1));
  });
  root.querySelector('#pf-stok-plus').addEventListener('click', () => {
    const cur = digitsToInt(stokEl.value);
    stokEl.value = String(cur + 1);
  });

  root.querySelector('#product-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const nama = namaEl.value.trim();
    if (!nama) return showError('Nama produk wajib diisi.', namaEl);
    if (modalEl.value.trim() === '') return showError('Harga modal wajib diisi.', modalEl);
    if (jualEl.value.trim() === '') return showError('Harga jual wajib diisi.', jualEl);
    const payload = {
      nama,
      satuan: satuanEl.value,
      hargaModal: digitsToInt(modalEl.value),
      hargaJual: digitsToInt(jualEl.value),
      stok: stokEl.value.trim() === '' ? 0 : digitsToInt(stokEl.value),
      stokMin: minEl.value.trim() === '' ? 0 : digitsToInt(minEl.value),
    };
    try {
      await saveProduct(payload, id);
      toast('Produk disimpan.');
      ctx.navigate('#/produk');
    } catch (err) {
      showError(err.message || 'Gagal menyimpan produk.');
    }
  });

  const deleteBtn = root.querySelector('#pf-delete');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus produk ini?',
        message: 'Produk akan dihapus permanen dari daftar.',
        confirmText: 'Hapus',
        cancelText: 'Batal',
        danger: true,
      });
      if (!ok) return;
      try {
        await deleteProduct(id);
        toast('Produk dihapus.');
        ctx.navigate('#/produk');
      } catch (err) {
        toast(err.message || 'Gagal menghapus produk.');
      }
    });
  }
}
