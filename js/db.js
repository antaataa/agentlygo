const DB_NAME = 'agentlygo';
const DB_VERSION = 1;
const OBJECT_STORES = ['products', 'customers', 'purchases', 'sales', 'payments', 'settings'];

let dbPromise = null;

export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in globalThis)) {
        reject(new Error('Browser tidak mendukung penyimpanan lokal (IndexedDB).'));
        return;
      }
      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of OBJECT_STORES) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, { keyPath: name === 'settings' ? 'key' : 'id' });
          }
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan lokal.'));
      req.onblocked = () => reject(new Error('Penyimpanan lokal sedang dipakai tab lain. Tutup tab lain lalu muat ulang.'));
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

function wrapRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Operasi penyimpanan gagal.'));
  });
}

export async function getAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(storeName, 'readonly');
    } catch (err) {
      reject(err);
      return;
    }
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error || new Error('Gagal membaca data.'));
  });
}

export async function put(storeName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(storeName, 'readwrite');
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan data.'));
    tx.onabort = () => reject(tx.error || new Error('Penyimpanan dibatalkan.'));
    tx.objectStore(storeName).put(value);
  });
}

export async function del(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(storeName, 'readwrite');
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Gagal menghapus data.'));
    tx.onabort = () => reject(tx.error || new Error('Penghapusan dibatalkan.'));
    tx.objectStore(storeName).delete(key);
  });
}

export async function runTx(storeNames, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(storeNames, mode);
    } catch (err) {
      reject(err);
      return;
    }
    let result;
    let settled = false;
    const fail = (err) => {
      if (settled) return;
      settled = true;
      reject(err || new Error('Operasi penyimpanan gagal.'));
    };
    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error || new Error('Penyimpanan dibatalkan.'));

    const stores = {};
    for (const name of storeNames) {
      const store = tx.objectStore(name);
      stores[name] = {
        get: (key) => wrapRequest(store.get(key)),
        getAll: () => wrapRequest(store.getAll()),
        put: (value) => wrapRequest(store.put(value)),
        add: (value) => wrapRequest(store.add(value)),
        delete: (key) => wrapRequest(store.delete(key)),
        clear: () => wrapRequest(store.clear()),
      };
    }

    Promise.resolve()
      .then(() => fn(stores))
      .then((value) => {
        result = value;
      })
      .catch((err) => {
        fail(err);
        try {
          tx.abort();
        } catch {
          // ignore
        }
      });
  });
}
