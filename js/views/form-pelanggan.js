import { getCustomer, saveCustomer } from '../store.js';
import { escapeHtml } from '../utils.js';
import { icon, topbarSub, toast } from '../ui.js';

export function render(root, ctx) {
  const editing = Boolean(ctx.params.id);
  const customer = editing ? getCustomer(ctx.params.id) : null;
  if (editing && !customer) {
    toast('Pelanggan tidak ditemukan.');
    ctx.navigate('#/pelanggan');
    return;
  }

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: editing ? 'Edit Pelanggan' : 'Tambah Pelanggan', back: '#/pelanggan' })}
    <main class="page">
      <form id="cust-form" class="card form-card" novalidate>
        <div class="field">
          <label class="field__label" for="c-nama">Nama Warung / Toko <span class="req">*</span></label>
          <input id="c-nama" class="input" type="text" value="${escapeHtml(customer ? customer.namaWarung : '')}" placeholder="Contoh: Warung Bu Sri" autocomplete="off">
        </div>
        <div class="field">
          <label class="field__label" for="c-pemilik">Nama Pemilik</label>
          <input id="c-pemilik" class="input" type="text" value="${escapeHtml(customer ? customer.namaPemilik || '' : '')}" placeholder="Contoh: Bu Sri" autocomplete="off">
        </div>
        <div class="field">
          <label class="field__label" for="c-wa">Nomor WhatsApp</label>
          <input id="c-wa" class="input" type="tel" inputmode="tel" value="${escapeHtml(customer ? customer.noWa || '' : '')}" placeholder="0812xxxxxxx" autocomplete="off">
          <p class="field__help">Dipakai untuk mengirim struk dan pengingat bon lewat WhatsApp.</p>
        </div>
        <div class="field">
          <label class="field__label" for="c-alamat">Alamat</label>
          <textarea id="c-alamat" class="input textarea" rows="2" placeholder="Nama jalan, RT/RW, patokan...">${escapeHtml(customer ? customer.alamat || '' : '')}</textarea>
        </div>
        <div class="field">
          <label class="field__label" for="c-catatan">Catatan</label>
          <textarea id="c-catatan" class="input textarea" rows="2" placeholder="Contoh: antar tiap Senin, bayar tiap awal bulan...">${escapeHtml(customer ? customer.catatan || '' : '')}</textarea>
        </div>
        <p class="form-error" id="c-error" hidden></p>
        <button type="submit" class="btn btn--primary btn--block">${icon('save')}<span>${editing ? 'Simpan Perubahan' : 'Simpan Pelanggan'}</span></button>
      </form>
    </main>
  </div>`;

  const form = root.querySelector('#cust-form');
  const namaEl = root.querySelector('#c-nama');
  const errEl = root.querySelector('#c-error');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const nama = namaEl.value.trim();
    if (!nama) {
      errEl.textContent = 'Nama warung/toko wajib diisi.';
      errEl.hidden = false;
      namaEl.focus();
      return;
    }
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      const saved = await saveCustomer(
        {
          namaWarung: nama,
          namaPemilik: root.querySelector('#c-pemilik').value.trim(),
          noWa: root.querySelector('#c-wa').value.trim(),
          alamat: root.querySelector('#c-alamat').value.trim(),
          catatan: root.querySelector('#c-catatan').value.trim(),
        },
        customer ? customer.id : null
      );
      toast(editing ? 'Perubahan pelanggan disimpan.' : 'Pelanggan ditambahkan.');
      ctx.navigate(`#/pelanggan/${saved.id}`);
    } catch (err) {
      errEl.textContent = err.message || 'Gagal menyimpan pelanggan.';
      errEl.hidden = false;
      submitBtn.disabled = false;
    }
  });
}
