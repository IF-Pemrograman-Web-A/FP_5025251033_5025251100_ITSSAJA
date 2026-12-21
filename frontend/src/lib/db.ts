// Pembungkus kecil IndexedDB: antrean perubahan offline (outbox) dan salinan keranjang.
const DB_NAME = 'itssaja'

export type StoreName = 'outbox' | 'carts'

let opening: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('outbox', { keyPath: 'key' })
      req.result.createObjectStore('carts', { keyPath: 'userId' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      opening = null
      reject(req.error)
    }
  })
  return opening
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode)
    const req = op(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result as T)
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}

export const dbGet = <T>(store: StoreName, key: IDBValidKey) => run<T | undefined>(store, 'readonly', (s) => s.get(key))
export const dbAll = <T>(store: StoreName) => run<T[]>(store, 'readonly', (s) => s.getAll())
export const dbPut = (store: StoreName, value: unknown) => run<void>(store, 'readwrite', (s) => s.put(value))
export const dbDelete = (store: StoreName, key: IDBValidKey) => run<void>(store, 'readwrite', (s) => s.delete(key))

/**
 * Baca lalu ubah (atau hapus, bila hasilnya null) dalam SATU transaksi,
 * agar tulisan yang lebih baru tidak ikut tertimpa.
 */
export async function dbUpdate<T>(store: StoreName, key: IDBValidKey, change: (value: T) => T | null): Promise<void> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    const s = tx.objectStore(store)
    const req = s.get(key)
    req.onsuccess = () => {
      if (req.result === undefined) return
      const next = change(req.result as T)
      if (next === null) s.delete(key)
      else s.put(next)
    }
    tx.oncomplete = () => resolve()
    tx.onerror = tx.onabort = () => reject(tx.error)
  })
}
