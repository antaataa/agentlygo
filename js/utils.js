const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function asDate(value) {
  if (value instanceof Date) return value;
  const d = new Date(value);
  return d;
}

export function formatRp(value) {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? '-' : '';
  return sign + 'Rp' + new Intl.NumberFormat('id-ID').format(Math.abs(n));
}

export function signedRp(value) {
  const n = Math.round(Number(value) || 0);
  return n > 0 ? `+${formatRp(n)}` : formatRp(n);
}

export function formatNumber(value) {
  return new Intl.NumberFormat('id-ID').format(Math.round(Number(value) || 0));
}

export function parseDigits(value) {
  return String(value ?? '').replace(/[^\d]/g, '');
}

export function digitsToInt(value) {
  const digits = parseDigits(value);
  return digits ? parseInt(digits, 10) : 0;
}

export function formatDate(value) {
  const d = asDate(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTime(value) {
  const d = asDate(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatDateTime(value) {
  const d = asDate(value);
  if (Number.isNaN(d.getTime())) return '-';
  return `${formatDate(d)} • ${formatTime(d)}`;
}

export function formatDateInput(value) {
  const d = asDate(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function dateInputToIso(value, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!m) return now.toISOString();
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const da = Number(m[3]);
  if (formatDateInput(now) === value) return now.toISOString();
  const d = new Date(y, mo - 1, da, 12, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return now.toISOString();
  return d.toISOString();
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

export function formatBackupRelative(iso) {
  if (!iso) return '';
  const d = asDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = startOfDay(now).getTime();
  const day = startOfDay(d).getTime();
  const oneDay = 24 * 60 * 60 * 1000;
  if (day === today) return `Hari ini, ${formatTime(d)}`;
  if (day === today - oneDay) return `Kemarin, ${formatTime(d)}`;
  return `${formatDate(d)}, ${formatTime(d)}`;
}

export function formatBackupFull(iso) {
  if (!iso) return '';
  const d = asDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(d)}, ${formatTime(d)}`;
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 11) return 'Selamat Pagi, Ibu';
  if (h < 15) return 'Selamat Siang, Ibu';
  if (h < 18) return 'Selamat Sore, Ibu';
  return 'Selamat Malam, Ibu';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeWa(phone) {
  let d = parseDigits(phone);
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  else if (d.startsWith('620')) d = '62' + d.slice(3);
  return d;
}

export function uid() {
  try {
    if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // ignore
  }
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function itemSummary(items) {
  const list = items || [];
  const parts = list.slice(0, 2).map((it) => `${it.qty} ${String(it.satuan || '').toLowerCase()} ${it.nama}`);
  let text = parts.join(', ');
  if (list.length > 2) text += `, +${list.length - 2} lainnya`;
  return text;
}

export function shortRp(value) {
  const v = Math.max(0, Number(value) || 0);
  if (v <= 0) return '';
  if (v >= 1_000_000) {
    const jt = Math.round((v / 1_000_000) * 10) / 10;
    return String(jt).replace('.', ',') + 'jt';
  }
  if (v >= 1000) return String(Math.round(v / 1000));
  return String(Math.round(v));
}

export function axisRp(value) {
  const v = Math.max(0, Number(value) || 0);
  if (v <= 0) return '0';
  if (v >= 1_000_000) {
    const jt = Math.round((v / 1_000_000) * 10) / 10;
    return String(jt).replace('.', ',') + 'jt';
  }
  if (v >= 1000) return Math.round(v / 1000) + 'rb';
  return String(Math.round(v));
}

export function niceMax(value) {
  const v = Number(value) || 0;
  if (v <= 0) return 100000;
  const exp = Math.floor(Math.log10(v));
  const base = Math.pow(10, exp);
  const frac = v / base;
  let nice;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 5) nice = 5;
  else nice = 10;
  return nice * base;
}

export function backupFilename(date = new Date()) {
  const d = asDate(date);
  return `agentlygo-backup-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}.json`;
}

export function downloadBlob(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
