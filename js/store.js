import * as db from './db.js';
import { uid } from './utils.js';
import {
  weightedAverageCost,
  allocatePayment,
  customerDebt,
  canVoidSale,
  validateBackup,
  PAY_METHODS,
} from './logic.js';

const DEFAULT_SETTINGS = { namaUsaha: '', lastBackupAt: '', saldoAwalKas: 0, schemaVersion: 1 };

function resolvePayMethod(metode) {
  if (metode === undefined || metode === null || metode === '') return 'cash';
  if (!PAY_METHODS.includes(metode)) throw new Error('Metode pembayaran tidak valid.');
  return metode;
}

export const state = {
  products: [],
  customers: [],
  purchases: [],
  sales: [],
  payments: [],
  settings: { ...DEFAULT_SETTINGS },
};

function byDateDesc(field) {
  return (a, b) => {
    const ta = new Date(a[field] || a.createdAt || 0).getTime();
    const tb = new Date(b[field] || b.createdAt || 0).getTime();
    return tb - ta;
  };
}

export async function loadAll() {
  const [products, customers, purchases, sales, payments, settingsRows] = await Promise.all([
    db.getAll('products'),
    db.getAll('customers'),
    db.getAll('purchases'),
    db.getAll('sales'),
    db.getAll('payments'),
    db.getAll('settings'),
  ]);
  state.products = products.sort((a, b) => String(a.nama).localeCompare(String(b.nama), 'id'));
  state.customers = customers.sort((a, b) => String(a.namaWarung).localeCompare(String(b.namaWarung), 'id'));
  state.purchases = purchases.sort(byDateDesc('tanggal'));
  state.sales = sales.sort(byDateDesc('tanggal'));
  state.payments = payments.sort(byDateDesc('tanggal'));
  const settings = { ...DEFAULT_SETTINGS };
  for (const row of settingsRows) {
    if (row && typeof row.key === 'string') settings[row.key] = row.value;
  }
  state.settings = settings;
}

export function getProduct(id) {
  return state.products.find((p) => p.id === id) || null;
}

export function getCustomer(id) {
  return state.customers.find((c) => c.id === id) || null;
}

export function getSale(id) {
  return state.sales.find((s) => s.id === id) || null;
}

export function getPurchase(id) {
  return state.purchases.find((p) => p.id === id) || null;
}

export async function saveProduct(data, id = null) {
  const nama = String(data.nama || '').trim();
  if (!nama) throw new Error('Nama produk wajib diisi.');
  const satuan = String(data.satuan || '').trim();
  if (!satuan) throw new Error('Satuan wajib dipilih.');
  const hargaModal = Math.max(0, Math.round(Number(data.hargaModal) || 0));
  const hargaJual = Math.max(0, Math.round(Number(data.hargaJual) || 0));
  const stok = Math.max(0, Math.trunc(Number(data.stok) || 0));
  const stokMin = Math.max(0, Math.trunc(Number(data.stokMin) || 0));
  const now = new Date().toISOString();
  const existing = id ? getProduct(id) : null;
  const product = existing
    ? { ...existing, nama, satuan, hargaModal, hargaJual, stok, stokMin, updatedAt: now }
    : { id: uid(), nama, satuan, hargaModal, hargaJual, stok, stokMin, createdAt: now, updatedAt: now };
  await db.put('products', product);
  await loadAll();
  return product;
}

export async function deleteProduct(id) {
  const usedInSales = state.sales.some((s) => (s.items || []).some((it) => it.productId === id));
  const usedInPurchases = state.purchases.some((p) => p.productId === id);
  if (usedInSales || usedInPurchases) {
    throw new Error('Produk sudah dipakai transaksi atau restok, tidak bisa dihapus.');
  }
  await db.del('products', id);
  await loadAll();
}

export async function saveCustomer(data, id = null) {
  const namaWarung = String(data.namaWarung || '').trim();
  if (!namaWarung) throw new Error('Nama warung/toko wajib diisi.');
  const payload = {
    namaWarung,
    namaPemilik: String(data.namaPemilik || '').trim(),
    noWa: String(data.noWa || '').trim(),
    alamat: String(data.alamat || '').trim(),
    catatan: String(data.catatan || '').trim(),
  };
  const existing = id ? getCustomer(id) : null;
  const now = new Date().toISOString();
  const customer = existing
    ? { ...existing, ...payload, updatedAt: now }
    : { id: uid(), ...payload, createdAt: now, updatedAt: now };
  await db.put('customers', customer);
  await loadAll();
  return customer;
}

export async function restock({ supplier, productId, qty, hargaModal, tanggal, metode }) {
  const payMethod = resolvePayMethod(metode);
  const supplierName = String(supplier || '').trim();
  if (!supplierName) throw new Error('Supplier wajib diisi.');
  const q = Number(qty);
  if (!Number.isInteger(q) || q < 1) throw new Error('Jumlah restok harus bilangan bulat minimal 1.');
  const modal = Number(hargaModal);
  if (!Number.isFinite(modal) || modal < 0) throw new Error('Harga modal tidak valid.');
  const modalInt = Math.round(modal);
  const now = new Date().toISOString();
  let purchase = null;
  await db.runTx(['products', 'purchases'], 'readwrite', async (tx) => {
    const p = await tx.products.get(productId);
    if (!p) throw new Error('Produk tidak ditemukan.');
    const newStock = p.stok + q;
    const newCost = weightedAverageCost(p.stok, p.hargaModal, q, modalInt);
    const updated = { ...p, stok: newStock, hargaModal: newCost, updatedAt: now };
    purchase = {
      id: uid(),
      tanggal: tanggal || now,
      supplier: supplierName,
      productId: p.id,
      namaProduk: p.nama,
      satuan: p.satuan,
      qty: q,
      hargaModal: modalInt,
      total: q * modalInt,
      metode: payMethod,
      catatan: '',
    };
    await tx.products.put(updated);
    await tx.purchases.put(purchase);
  });
  await loadAll();
  return purchase;
}

export async function createSale({ customerId, items, status, tanggal, metode }) {
  if (!customerId) throw new Error('Pelanggan belum dipilih.');
  if (!Array.isArray(items) || items.length === 0) throw new Error('Belum ada produk di daftar belanja.');
  if (status !== 'lunas' && status !== 'bon') throw new Error('Cara bayar tidak valid.');
  const payMethod = status === 'lunas' ? resolvePayMethod(metode) : '';
  const seen = new Set();
  for (const it of items) {
    if (seen.has(it.productId)) throw new Error('Produk duplikat di daftar belanja.');
    seen.add(it.productId);
  }
  const now = new Date().toISOString();
  const saleDate = tanggal || now;
  let sale = null;
  await db.runTx(['products', 'customers', 'sales'], 'readwrite', async (tx) => {
    const customer = await tx.customers.get(customerId);
    if (!customer) throw new Error('Pelanggan tidak ditemukan.');
    const snapshots = [];
    for (const it of items) {
      const qty = Number(it.qty);
      const price = Number(it.hargaJual);
      if (!Number.isInteger(qty) || qty < 1) throw new Error('Jumlah barang harus bilangan bulat minimal 1.');
      if (!Number.isFinite(price) || price < 0) throw new Error('Harga jual tidak valid.');
      const p = await tx.products.get(it.productId);
      if (!p) throw new Error('Produk tidak ditemukan.');
      if (qty > p.stok) throw new Error(`Stok ${p.nama} tidak cukup (tersedia ${p.stok} ${p.satuan}).`);
      snapshots.push({
        productId: p.id,
        nama: p.nama,
        satuan: p.satuan,
        qty,
        hargaJual: Math.round(price),
        hargaModal: Number(p.hargaModal) || 0,
      });
      await tx.products.put({ ...p, stok: p.stok - qty, updatedAt: now });
    }
    const total = snapshots.reduce((sum, it) => sum + it.hargaJual * it.qty, 0);
    const laba = snapshots.reduce((sum, it) => sum + (it.hargaJual - it.hargaModal) * it.qty, 0);
    sale = {
      id: uid(),
      tanggal: saleDate,
      customerId,
      items: snapshots,
      total,
      laba: Math.round(laba),
      status,
      metode: payMethod,
      sisaTagihan: status === 'bon' ? total : 0,
      voided: false,
      voidedAt: null,
      createdAt: now,
    };
    await tx.sales.put(sale);
  });
  await loadAll();
  return sale;
}

export async function voidSale(saleId) {
  const sale = getSale(saleId);
  if (!sale) throw new Error('Transaksi tidak ditemukan.');
  if (sale.voided) throw new Error('Transaksi sudah dibatalkan.');
  if (!canVoidSale(sale, state.payments)) {
    throw new Error('Transaksi bon ini sudah memiliki pembayaran sehingga tidak bisa dibatalkan.');
  }
  const now = new Date().toISOString();
  await db.runTx(['products', 'sales'], 'readwrite', async (tx) => {
    const s = await tx.sales.get(saleId);
    if (!s) throw new Error('Transaksi tidak ditemukan.');
    if (s.voided) throw new Error('Transaksi sudah dibatalkan.');
    for (const it of s.items || []) {
      const p = await tx.products.get(it.productId);
      if (p) {
        p.stok = (Number(p.stok) || 0) + (Number(it.qty) || 0);
        p.updatedAt = now;
        await tx.products.put(p);
      }
    }
    s.voided = true;
    s.voidedAt = now;
    s.sisaTagihan = 0;
    await tx.sales.put(s);
  });
  await loadAll();
}

export async function recordPayment({ customerId, jumlah, tanggal, catatan, metode }) {
  const payMethod = resolvePayMethod(metode);
  const amount = Number(jumlah);
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Nominal bayar harus bilangan bulat lebih dari 0.');
  if (!getCustomer(customerId)) throw new Error('Pelanggan tidak ditemukan.');
  const now = new Date().toISOString();
  let payment = null;
  await db.runTx(['sales', 'payments'], 'readwrite', async (tx) => {
    const allSales = await tx.sales.getAll();
    const debt = customerDebt(allSales, customerId);
    if (debt <= 0) throw new Error('Pelanggan ini tidak memiliki piutang.');
    if (amount > debt) throw new Error('Nominal melebihi total piutang pelanggan.');
    const { allocations, remaining } = allocatePayment(
      allSales.filter((s) => s.customerId === customerId),
      amount
    );
    if (remaining > 0 || allocations.length === 0) throw new Error('Gagal mengalokasikan pembayaran.');
    for (const al of allocations) {
      const s = await tx.sales.get(al.saleId);
      if (!s) throw new Error('Transaksi bon tidak ditemukan.');
      s.sisaTagihan = Math.max(0, (Number(s.sisaTagihan) || 0) - al.jumlah);
      await tx.sales.put(s);
    }
    payment = {
      id: uid(),
      tanggal: tanggal || now,
      customerId,
      jumlah: amount,
      alokasi: allocations,
      metode: payMethod,
      jenis: debt - amount === 0 ? 'pelunasan' : 'sebagian',
      catatan: String(catatan || '').trim(),
      createdAt: now,
    };
    await tx.payments.put(payment);
  });
  await loadAll();
  return payment;
}

export async function setSetting(key, value) {
  await db.put('settings', { key, value });
  state.settings = { ...state.settings, [key]: value };
}

export function buildBackup() {
  return {
    app: 'AgentlyGo',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      products: state.products,
      customers: state.customers,
      purchases: state.purchases,
      sales: state.sales,
      payments: state.payments,
      settings: { ...state.settings },
    },
  };
}

export async function markBackupDone(at = new Date().toISOString()) {
  await setSetting('lastBackupAt', at);
}

export async function restoreBackup(obj) {
  const check = validateBackup(obj);
  if (!check.ok) throw new Error(check.error);
  const d = obj.data;
  const stores = ['products', 'customers', 'purchases', 'sales', 'payments', 'settings'];
  await db.runTx(stores, 'readwrite', async (tx) => {
    for (const name of stores) await tx[name].clear();
    for (const name of ['products', 'customers', 'purchases', 'sales', 'payments']) {
      for (const item of d[name]) await tx[name].put(item);
    }
    const settings = { ...DEFAULT_SETTINGS, ...d.settings };
    for (const [key, value] of Object.entries(settings)) {
      await tx.settings.put({ key, value });
    }
  });
  await loadAll();
}

export async function clearAllData() {
  const stores = ['products', 'customers', 'purchases', 'sales', 'payments', 'settings'];
  await db.runTx(stores, 'readwrite', async (tx) => {
    for (const name of stores) await tx[name].clear();
  });
  await loadAll();
}
