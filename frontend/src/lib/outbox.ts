// Perubahan yang dibuat saat offline disimpan di IndexedDB lalu dikirim saat tersambung.
//  - keranjang: satu entri per barang berisi jumlah akhir (0 = hapus), jadi aman dikirim ulang
//  - produk baru: membawa client_ref, sehingga server tidak membuat duplikat
import { useEffect, useState } from 'react'
import { api, ApiError, isUnreachable } from './api'
import { dbAll, dbDelete, dbPut, dbUpdate } from './db'

interface Base {
  key: string
  userId: number
  rev: string // berubah tiap ditimpa, agar entri yang lebih baru tidak ikut terhapus
  createdAt: number
}
export interface CartEntry extends Base {
  kind: 'cart'
  itemId: number
  title: string
  quantity: number
  waiting?: boolean // pengiriman pernah gagal; ditampilkan sebagai "menunggu sinkron"
}
export interface ProductEntry extends Base {
  kind: 'product'
  fields: Record<string, string>
  photo: File | null
  error?: string // ditolak server; menunggu user membuang atau memasukkan ulang
}
export type Entry = CartEntry | ProductEntry

const CHANGED = 'itssaja:outbox'
const changed = () => window.dispatchEvent(new Event(CHANGED))

export function newId(): string {
  // randomUUID hanya ada di konteks aman (HTTPS/localhost).
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

async function entries(userId: number): Promise<Entry[]> {
  const all = await dbAll<Entry>('outbox')
  return all.filter((e) => e.userId === userId).sort((a, b) => a.createdAt - b.createdAt)
}

export async function queueCart(userId: number, itemId: number, title: string, quantity: number) {
  const entry: CartEntry = { key: `cart:${userId}:${itemId}`, kind: 'cart', userId, itemId, title, quantity, rev: newId(), createdAt: Date.now() }
  await dbPut('outbox', entry)
  changed()
}

export async function queueProduct(userId: number, fields: Record<string, string>, photo: File | null) {
  const entry: ProductEntry = { key: `product:${fields.client_ref}`, kind: 'product', userId, fields, photo, rev: newId(), createdAt: Date.now() }
  await dbPut('outbox', entry)
  changed()
}

export async function discard(key: string) {
  await dbDelete('outbox', key)
  changed()
}

async function removeIfSame(entry: Entry) {
  await dbUpdate<Entry>('outbox', entry.key, (latest) => (latest.rev === entry.rev ? null : latest))
  changed()
}

/** Tandai perubahan keranjang yang belum terkirim. */
export async function markWaiting(userId: number) {
  for (const e of await entries(userId)) {
    if (e.kind === 'cart' && !e.waiting) await dbUpdate<CartEntry>('outbox', e.key, (latest) => ({ ...latest, waiting: true }))
  }
  changed()
}

/** Entri yang perlu diberitahukan ke user (bukan yang sekadar sedang dikirim). */
export const isWaiting = (e: Entry) => (e.kind === 'product' ? !e.error : !!e.waiting)

export function productForm(fields: Record<string, string>, photo: File | null): FormData {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) form.set(k, v)
  if (photo) form.set('photo', photo, photo.name)
  return form
}

// Galat yang layak dicoba lagi nanti (bukan salah datanya).
const retryLater = (e: unknown) => !(e instanceof ApiError) || isUnreachable(e) || [401, 429, 500].includes(e.status)

/** Kirim perubahan keranjang. Melempar bila server belum terjangkau; mengembalikan pesan yang ditolak. */
export async function flushCart(userId: number): Promise<string[]> {
  const rejected: string[] = []
  for (const e of await entries(userId)) {
    if (e.kind !== 'cart') continue
    try {
      if (e.quantity > 0) await api.setCartQuantity(e.itemId, e.quantity)
      else await api.removeFromCart(e.itemId)
    } catch (err) {
      if (retryLater(err)) throw err
      rejected.push(`${e.title}: ${(err as ApiError).message}`)
    }
    await removeIfSame(e)
  }
  return rejected
}

let productRun: Promise<number> | null = null

/** Kirim produk yang dibuat saat offline. Mengembalikan jumlah yang berhasil. */
export function flushProducts(userId: number): Promise<number> {
  productRun ??= (async () => {
    let sent = 0
    for (const e of await entries(userId)) {
      if (e.kind !== 'product' || e.error) continue
      try {
        await api.createItem(productForm(e.fields, e.photo))
        await removeIfSame(e)
        sent += 1
      } catch (err) {
        if (retryLater(err)) break
        const a = err as ApiError
        const error = Object.entries(a.fields).map(([k, v]) => `${k} ${v}`).join('; ') || a.message
        await dbUpdate<ProductEntry>('outbox', e.key, (latest) => ({ ...latest, error }))
        changed()
      }
    }
    return sent
  })().finally(() => {
    productRun = null
  })
  return productRun
}

export function useOutbox(userId: number | null): Entry[] {
  const [list, setList] = useState<Entry[]>([])
  useEffect(() => {
    let live = true
    const load = () => {
      if (userId === null) return setList([])
      entries(userId).then((l) => live && setList(l)).catch(() => {})
    }
    load()
    window.addEventListener(CHANGED, load)
    return () => {
      live = false
      window.removeEventListener(CHANGED, load)
    }
  }, [userId])
  return list
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}
