function toInt(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function weightedAverageCost(stockLama, modalLama, qty, modalBaru) {
  const s = Math.max(0, toInt(stockLama));
  const q = toInt(qty);
  const oldCost = Number(modalLama) || 0;
  const newCost = Number(modalBaru) || 0;
  if (q <= 0) return Math.round(oldCost);
  if (s <= 0) return Math.round(newCost);
  return Math.round((s * oldCost + q * newCost) / (s + q));
}

export function lineSubtotal(price, qty) {
  return Math.round(Number(price) || 0) * toInt(qty);
}

export function saleTotal(items) {
  return (items || []).reduce((sum, it) => sum + lineSubtotal(it.hargaJual, it.qty), 0);
}

export function saleProfit(items) {
  return (items || []).reduce(
    (sum, it) => sum + (Math.round(Number(it.hargaJual) || 0) - (Number(it.hargaModal) || 0)) * toInt(it.qty),
    0
  );
}

export const PAY_METHODS = ['cash', 'transfer'];

export function normalizePayMethod(value) {
  return value === 'transfer' ? 'transfer' : 'cash';
}

export function payMethodLabel(value) {
  if (value === 'cash') return 'Cash';
  if (value === 'transfer') return 'Transfer';
  return '';
}

export function stockStatus(product) {
  if (!product) return 'aman';
  if ((Number(product.stok) || 0) <= 0) return 'habis';
  if ((Number(product.stok) || 0) <= (Number(product.stokMin) || 0)) return 'menipis';
  return 'aman';
}

export function validateSale({ customerId, items, products }) {
  const errors = [];
  if (!customerId) errors.push('Pelanggan belum dipilih.');
  if (!Array.isArray(items) || items.length === 0) errors.push('Belum ada produk di daftar belanja.');
  const list = products || [];
  for (const it of items || []) {
    const p = list.find((x) => x.id === it.productId);
    if (!p) {
      errors.push('Ada produk yang tidak ditemukan.');
      continue;
    }
    const qty = Number(it.qty);
    const price = Number(it.hargaJual);
    if (!Number.isInteger(qty) || qty < 1) errors.push(`Jumlah ${p.nama} harus bilangan bulat minimal 1.`);
    if (qty > p.stok) errors.push(`Stok ${p.nama} tidak cukup (tersedia ${p.stok} ${p.satuan}).`);
    if (!Number.isInteger(price) || price < 0) errors.push(`Harga ${p.nama} tidak valid.`);
  }
  return { ok: errors.length === 0, errors };
}

export function customerDebt(sales, customerId) {
  return (sales || [])
    .filter((s) => s.customerId === customerId && s.status === 'bon' && !s.voided && (s.sisaTagihan || 0) > 0)
    .reduce((sum, s) => sum + s.sisaTagihan, 0);
}

export function totalOutstanding(sales) {
  return (sales || [])
    .filter((s) => s.status === 'bon' && !s.voided && (s.sisaTagihan || 0) > 0)
    .reduce((sum, s) => sum + s.sisaTagihan, 0);
}

export function activeBonCount(sales, customerId = null) {
  return (sales || []).filter(
    (s) =>
      s.status === 'bon' &&
      !s.voided &&
      (s.sisaTagihan || 0) > 0 &&
      (customerId === null || s.customerId === customerId)
  ).length;
}

export function customersWithDebt(sales) {
  const ids = new Set();
  for (const s of sales || []) {
    if (s.status === 'bon' && !s.voided && (s.sisaTagihan || 0) > 0) ids.add(s.customerId);
  }
  return ids.size;
}

export function allocatePayment(sales, amount) {
  const amt = toInt(amount);
  if (amt <= 0) return { allocations: [], remaining: amt, total: 0 };
  const bills = (sales || [])
    .filter((s) => s.status === 'bon' && !s.voided && (s.sisaTagihan || 0) > 0)
    .slice()
    .sort((a, b) => {
      const ta = String(a.createdAt || a.tanggal || '');
      const tb = String(b.createdAt || b.tanggal || '');
      return ta.localeCompare(tb) || String(a.id).localeCompare(String(b.id));
    });
  let remaining = amt;
  const allocations = [];
  for (const sale of bills) {
    if (remaining <= 0) break;
    const take = Math.min(sale.sisaTagihan, remaining);
    if (take > 0) {
      allocations.push({ saleId: sale.id, jumlah: take });
      remaining -= take;
    }
  }
  return { allocations, remaining, total: amt - remaining };
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function endOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function periodRange(period, now = new Date()) {
  const base = now instanceof Date ? now : new Date(now);
  if (period === 'all') return { start: new Date(0), end: new Date(8640000000000000) };
  if (period === 'week') {
    const day = base.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    const start = startOfDay(new Date(base.getFullYear(), base.getMonth(), base.getDate() + diff));
    const end = endOfDay(new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6));
    return { start, end };
  }
  if (period === 'month') {
    const start = startOfDay(new Date(base.getFullYear(), base.getMonth(), 1));
    const end = endOfDay(new Date(base.getFullYear(), base.getMonth() + 1, 0));
    return { start, end };
  }
  return { start: startOfDay(base), end: endOfDay(base) };
}

export function recordsInRange(records, start, end) {
  const s = start instanceof Date ? start.getTime() : new Date(start).getTime();
  const e = end instanceof Date ? end.getTime() : new Date(end).getTime();
  return (records || []).filter((record) => {
    if (!record) return false;
    const t = new Date(record.tanggal || record.createdAt).getTime();
    return !Number.isNaN(t) && t >= s && t <= e;
  });
}

export function salesInRange(sales, start, end) {
  return recordsInRange(sales, start, end);
}

export function summarizeSales(sales) {
  const active = (sales || []).filter((s) => !s.voided);
  return {
    omzet: active.reduce((sum, s) => sum + (Number(s.total) || 0), 0),
    laba: active.reduce((sum, s) => sum + (Number(s.laba) || 0), 0),
    jumlah: active.length,
  };
}

export function topProducts(sales, limit = 5) {
  const map = new Map();
  for (const sale of sales || []) {
    if (sale.voided) continue;
    for (const it of sale.items || []) {
      const key = it.productId || it.nama;
      const entry = map.get(key) || { productId: it.productId, nama: it.nama, satuan: it.satuan, qty: 0 };
      entry.qty += Number(it.qty) || 0;
      entry.nama = it.nama;
      entry.satuan = it.satuan;
      map.set(key, entry);
    }
  }
  return [...map.values()]
    .sort((a, b) => b.qty - a.qty || a.nama.localeCompare(b.nama, 'id'))
    .slice(0, limit);
}

export function dailySeries(sales, now = new Date(), days = 7) {
  const base = now instanceof Date ? now : new Date(now);
  const result = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i);
    const start = startOfDay(d).getTime();
    const end = endOfDay(d).getTime();
    const total = (sales || [])
      .filter((s) => {
        if (s.voided) return false;
        const t = new Date(s.tanggal || s.createdAt).getTime();
        return t >= start && t <= end;
      })
      .reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    result.push({ date: d, label: WEEKDAYS[d.getDay()], total });
  }
  return result;
}

export function salesByMethod(sales) {
  const result = {
    cash: { total: 0, count: 0 },
    transfer: { total: 0, count: 0 },
  };
  for (const sale of sales || []) {
    if (!sale || sale.voided || sale.status !== 'lunas') continue;
    const key = normalizePayMethod(sale.metode);
    result[key].total += Math.round(Number(sale.total) || 0);
    result[key].count += 1;
  }
  return result;
}

export function moneyByMethod({ sales = [], payments = [], purchases = [] } = {}) {
  const result = {
    cash: { total: 0, count: 0 },
    transfer: { total: 0, count: 0 },
  };
  for (const sale of sales || []) {
    if (!sale || sale.voided || sale.status !== 'lunas') continue;
    const key = normalizePayMethod(sale.metode);
    result[key].total += Math.round(Number(sale.total) || 0);
    result[key].count += 1;
  }
  for (const payment of payments || []) {
    if (!payment) continue;
    const key = normalizePayMethod(payment.metode);
    result[key].total += Math.round(Number(payment.jumlah) || 0);
    result[key].count += 1;
  }
  for (const purchase of purchases || []) {
    if (!purchase) continue;
    const key = normalizePayMethod(purchase.metode);
    result[key].total -= Math.round(Number(purchase.total) || 0);
  }
  return result;
}

export function debtorList(sales, customers = []) {
  const map = new Map();
  for (const sale of sales || []) {
    if (!sale || sale.voided || sale.status !== 'bon') continue;
    const sisa = Math.round(Number(sale.sisaTagihan) || 0);
    if (sisa <= 0) continue;
    const key = sale.customerId || '';
    const entry = map.get(key) || { customerId: key, total: 0, bonCount: 0 };
    entry.total += sisa;
    entry.bonCount += 1;
    map.set(key, entry);
  }
  const byId = new Map((customers || []).map((c) => [c.id, c]));
  return [...map.values()]
    .map((entry) => {
      const customer = byId.get(entry.customerId);
      return { ...entry, nama: customer ? customer.namaWarung : 'Pelanggan' };
    })
    .sort((a, b) => b.total - a.total || a.nama.localeCompare(b.nama, 'id'));
}

export function saleDisplayStatus(sale) {
  if (!sale) return 'void';
  if (sale.voided) return 'void';
  if (sale.status === 'bon' && (sale.sisaTagihan || 0) > 0) return 'bon';
  return 'lunas';
}

export function canVoidSale(sale, payments) {
  if (!sale || sale.voided) return false;
  if (sale.status !== 'bon') return true;
  return !(payments || []).some((p) => (p.alokasi || []).some((a) => a.saleId === sale.id));
}

export function validateBackup(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { ok: false, error: 'Format file backup tidak valid.' };
  }
  if (obj.app !== 'AgentlyGo') return { ok: false, error: 'File ini bukan backup AgentlyGo.' };
  if (obj.schemaVersion !== 1) return { ok: false, error: 'Versi backup tidak didukung.' };
  const d = obj.data;
  if (!d || typeof d !== 'object') return { ok: false, error: 'Data backup tidak lengkap.' };
  for (const key of ['products', 'customers', 'purchases', 'sales', 'payments']) {
    if (!Array.isArray(d[key])) return { ok: false, error: `Data ${key} tidak valid.` };
  }
  if (!d.settings || typeof d.settings !== 'object' || Array.isArray(d.settings)) {
    return { ok: false, error: 'Pengaturan backup tidak valid.' };
  }
  if (!d.products.every((p) => p && typeof p.id === 'string' && typeof p.nama === 'string' && Number.isFinite(Number(p.stok)))) {
    return { ok: false, error: 'Data produk tidak valid.' };
  }
  if (!d.customers.every((c) => c && typeof c.id === 'string' && typeof c.namaWarung === 'string')) {
    return { ok: false, error: 'Data pelanggan tidak valid.' };
  }
  if (!d.purchases.every((p) => p && typeof p.id === 'string')) {
    return { ok: false, error: 'Data restok tidak valid.' };
  }
  if (!d.sales.every((s) => s && typeof s.id === 'string' && Array.isArray(s.items) && Number.isFinite(Number(s.total)))) {
    return { ok: false, error: 'Data transaksi tidak valid.' };
  }
  if (!d.payments.every((p) => p && typeof p.id === 'string' && Array.isArray(p.alokasi))) {
    return { ok: false, error: 'Data pembayaran tidak valid.' };
  }
  return { ok: true };
}
