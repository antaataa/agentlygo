import {
  state,
  setSetting,
  buildBackup,
  markBackupDone,
  restoreBackup,
  clearAllData,
} from '../store.js';
import { validateBackup } from '../logic.js';
import { escapeHtml, backupFilename, downloadBlob, formatBackupFull, parseDigits, digitsToInt } from '../utils.js';
import { icon, topbarSub, confirmDialog, toast } from '../ui.js';

export function render(root, ctx) {
  const lastBackup = state.settings.lastBackupAt;
  const lastBackupText = lastBackup ? `Terakhir backup: ${formatBackupFull(lastBackup)}` : 'Belum pernah backup';
  const saldoAwal = Math.max(0, Math.round(Number(state.settings.saldoAwalKas) || 0));

  root.innerHTML = `<div class="screen screen--sub">
    ${topbarSub({ title: 'Pengaturan', back: '#/beranda' })}
    <main class="page">
      <section class="card form-card">
        <h2 class="section-title">Toko</h2>
        <div class="field">
          <label class="field__label" for="set-nama">Nama Usaha</label>
          <input id="set-nama" class="input" type="text" value="${escapeHtml(state.settings.namaUsaha || '')}" placeholder="Contoh: Grosir Ibu Sari" autocomplete="off">
          <p class="field__help">Opsional. Jika diisi, nama usaha tampil di struk dan bagikan WhatsApp.</p>
        </div>
      </section>

      <section class="card form-card">
        <h2 class="section-title">Kas</h2>
        <div class="field">
          <label class="field__label" for="set-saldo-awal">Uang Awal Usaha (Rp)</label>
          <div class="input-wrap">
            <span class="input-prefix">Rp</span>
            <input id="set-saldo-awal" class="input" type="text" inputmode="numeric" value="${saldoAwal}" placeholder="0" autocomplete="off">
          </div>
          <p class="field__help">Uang tunai dan saldo rekening/e-wallet yang ada saat mulai mencatat di AgentlyGo. Dipakai untuk menghitung Saldo Kas di Arus Kas. Isi 0 jika tidak perlu.</p>
        </div>
      </section>

      <section class="card form-card">
        <h2 class="section-title">Data &amp; Backup</h2>
        <p class="card-text">Data tersimpan di HP ini. Backup rutin agar data tetap aman jika HP hilang atau rusak.</p>
        <div class="backup-status">
          ${icon('cloud_done')}
          <span id="backup-status-text">${escapeHtml(lastBackupText)}</span>
        </div>
        <button type="button" class="btn btn--primary btn--block" id="btn-backup">${icon('download')}<span>Backup Sekarang</span></button>
        <button type="button" class="btn btn--outline btn--block" id="btn-restore">${icon('upload_file')}<span>Pulihkan dari File</span></button>
        <input type="file" id="restore-file" accept=".json,application/json" hidden>
      </section>

      <section class="card form-card">
        <h2 class="section-title">Lainnya</h2>
        <button type="button" class="btn btn--danger-outline btn--block" id="btn-wipe">${icon('delete_forever')}<span>Hapus Semua Data</span></button>
        <p class="field__help">Semua produk, pelanggan, transaksi, dan pengaturan di HP ini akan dihapus permanen.</p>
      </section>

      <div class="banner">${icon('offline_bolt')}<span>Data tersimpan di HP ini, aplikasi bisa dipakai tanpa internet.</span></div>
      <p class="app-version">AgentlyGo v1.0.0</p>
    </main>
  </div>`;

  const namaEl = root.querySelector('#set-nama');
  namaEl.addEventListener('change', async () => {
    try {
      await setSetting('namaUsaha', namaEl.value.trim());
      toast('Nama usaha disimpan.');
    } catch (err) {
      toast(err.message || 'Gagal menyimpan nama usaha.');
    }
  });

  const saldoEl = root.querySelector('#set-saldo-awal');
  saldoEl.addEventListener('input', () => {
    saldoEl.value = parseDigits(saldoEl.value);
  });
  saldoEl.addEventListener('change', async () => {
    const val = digitsToInt(saldoEl.value);
    saldoEl.value = String(val);
    try {
      await setSetting('saldoAwalKas', val);
      toast('Uang awal usaha disimpan.');
    } catch (err) {
      toast(err.message || 'Gagal menyimpan uang awal usaha.');
    }
  });

  const statusText = root.querySelector('#backup-status-text');
  root.querySelector('#btn-backup').addEventListener('click', async () => {
    try {
      const now = new Date();
      const data = buildBackup();
      downloadBlob(backupFilename(now), JSON.stringify(data, null, 2));
      await markBackupDone(now.toISOString());
      statusText.textContent = `Terakhir backup: ${formatBackupFull(now.toISOString())}`;
      toast('Backup diunduh. Simpan file di tempat aman.');
    } catch (err) {
      toast(err.message || 'Gagal membuat backup.');
    }
  });

  const fileEl = root.querySelector('#restore-file');
  root.querySelector('#btn-restore').addEventListener('click', () => {
    fileEl.value = '';
    fileEl.click();
  });
  fileEl.addEventListener('change', async () => {
    const file = fileEl.files && fileEl.files[0];
    if (!file) return;
    let obj = null;
    try {
      obj = JSON.parse(await file.text());
    } catch {
      toast('File tidak bisa dibaca. Pastikan file backup .json yang benar.');
      return;
    }
    const check = validateBackup(obj);
    if (!check.ok) {
      toast(check.error);
      return;
    }
    const d = obj.data;
    const ok = await confirmDialog({
      title: 'Pulihkan data dari backup?',
      message: `Semua data di HP ini akan diganti dengan isi backup (${d.products.length} produk, ${d.customers.length} pelanggan, ${d.sales.length} transaksi). Tindakan ini tidak bisa dibatalkan.`,
      confirmText: 'Pulihkan',
      cancelText: 'Batal',
      danger: true,
    });
    if (!ok) return;
    try {
      await restoreBackup(obj);
      toast('Data berhasil dipulihkan.');
      ctx.navigate('#/beranda');
    } catch (err) {
      toast(err.message || 'Gagal memulihkan data.');
    }
  });

  root.querySelector('#btn-wipe').addEventListener('click', async () => {
    const ok1 = await confirmDialog({
      title: 'Hapus semua data?',
      message: 'Semua produk, pelanggan, transaksi, dan pengaturan di HP ini akan dihapus permanen. Pastikan Anda sudah punya backup.',
      confirmText: 'Lanjutkan',
      cancelText: 'Batal',
      danger: true,
    });
    if (!ok1) return;
    const ok2 = await confirmDialog({
      title: 'Yakin hapus semuanya?',
      message: 'Tindakan ini tidak bisa dibatalkan. Data yang belum dibackup akan hilang.',
      confirmText: 'Hapus Permanen',
      cancelText: 'Batal',
      danger: true,
    });
    if (!ok2) return;
    try {
      await clearAllData();
      toast('Semua data berhasil dihapus.');
      ctx.navigate('#/beranda');
    } catch (err) {
      toast(err.message || 'Gagal menghapus data.');
    }
  });
}
