import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, isAbort, isUnreachable, type CartLine, type Item } from '../lib/api'
import { dbGet, dbPut } from '../lib/db'
import { flushCart, markWaiting, queueCart } from '../lib/outbox'
import { useAuth } from './AuthContext'

export type CartItem = CartLine

// Batas jumlah yang diterima server (harus sama dengan maxStock di backend).
const MAX_QUANTITY = 1_000_000

type Action =
  | { type: 'add'; item: Item }
  | { type: 'setQuantity'; itemId: number; quantity: number }
  | { type: 'remove'; itemId: number }
  | { type: 'limit'; itemId: number; stock: number }
  | { type: 'replace'; items: CartItem[] }

// Jumlah di keranjang tidak pernah melebihi stok yang diketahui (stok dari data item terakhir).
const clamp = (quantity: number, stock: number) => Math.max(1, Math.min(quantity, stock))

// Reducer ini hanya PERKIRAAN SEMENTARA (optimistic) agar tombol terasa instan.
// Yang benar selalu jawaban server: setiap respons menimpa seluruh state lewat 'replace'.
function reducer(items: CartItem[], action: Action): CartItem[] {
  switch (action.type) {
    case 'add': {
      if (action.item.stock < 1) return items
      const existing = items.find((i) => i.item.id === action.item.id)
      if (existing) {
        return items.map((i) =>
          i.item.id === action.item.id
            ? { item: action.item, quantity: clamp(i.quantity + 1, action.item.stock) }
            : i,
        )
      }
      return [...items, { item: action.item, quantity: 1 }]
    }
    case 'setQuantity':
      return items.map((i) =>
        i.item.id === action.itemId ? { ...i, quantity: clamp(action.quantity, i.item.stock) } : i,
      )
    case 'remove':
      return items.filter((i) => i.item.id !== action.itemId)
    case 'limit':
      // Stok sebenarnya (dari server) lebih kecil dari yang kita kira: sesuaikan, atau buang bila habis.
      return items.flatMap((i) => {
        if (i.item.id !== action.itemId) return [i]
        if (action.stock < 1) return []
        return [{ item: { ...i.item, stock: action.stock }, quantity: clamp(i.quantity, action.stock) }]
      })
    case 'replace':
      return action.items
  }
}

interface CartContextValue {
  items: CartItem[]
  totalItems: number
  totalPrice: number
  /** true selama keranjang user yang baru login sedang dimuat dari server. */
  loading: boolean
  /** Pesan bila perubahan terakhir gagal disimpan ke server; kosong bila baik-baik saja. */
  syncError: string
  /** Menambah 1. Mengembalikan pesan error (kosong bila berhasil). */
  addItem: (item: Item) => Promise<string>
  setQuantity: (itemId: number, quantity: number) => void
  removeItem: (itemId: number) => void
  /** Stok sebenarnya lebih kecil dari yang diminta (409 saat checkout): sesuaikan jumlah, atau buang bila habis. */
  limitStock: (itemId: number, stock: number) => void
  /** Ambil ulang dari server (stok/harga terkini). */
  refresh: () => Promise<string>
  /** Dipanggil setelah checkout berhasil: server sudah mengosongkan baris yang dipesan. */
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

// Keranjang tersimpan di server (tabel cart_items), jadi bertahan saat refresh, ganti browser,
// atau ganti perangkat. Alur: user login -> keranjang dimuat -> tiap perubahan langsung terlihat
// (optimistic) lalu dikirim ke server, dan jawaban server menimpa tampilan.
//
// Semua request keranjang dijalankan BERURUTAN lewat satu antrean, supaya klik cepat
// (+ + + atau ketik angka) tidak saling menimpa karena jawaban tiba tidak berurutan.
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [items, setItems] = useReducer((_: CartItem[], next: CartItem[]) => next, [])
  const [loaded, setLoaded] = useState(false)
  const [syncError, setSyncError] = useState('')

  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const pending = useRef(0) // request yang belum selesai (termasuk yang sedang berjalan)
  const epoch = useRef(0) // naik setiap user berganti; hasil/permintaan milik user lama dibuang

  const current = useRef<CartItem[]>([]) // isi keranjang terbaru, bisa dibaca seketika
  const owner = useRef<number | null>(null) // pemilik isi itu; null = belum dimuat
  const dispatch = useCallback((action: Action) => {
    current.current = reducer(current.current, action)
    setItems(current.current)
    if (owner.current !== null) {
      // Salinan untuk dibuka saat offline.
      dbPut('carts', { userId: owner.current, items: current.current }).catch(() => {})
    }
  }, [])

  const fetched = useRef(false) // keranjang server sudah diambil (atau dipastikan tidak terjangkau)

  // Setiap operasi mengirim dulu antrean di IndexedDB, lalu menjalankan op.
  const enqueue = useCallback((op: () => Promise<{ items: CartItem[] }>): Promise<string> => {
    const user = owner.current
    const mine = epoch.current
    pending.current += 1
    const run = queue.current.then(async (): Promise<string> => {
      try {
        // User berganti selagi antre: jangan jalankan, karena token sekarang milik user lain.
        if (epoch.current !== mine) return ''
        const rejected = user === null ? [] : await flushCart(user)
        const cart = await op()
        if (epoch.current !== mine) return ''
        fetched.current = true
        // Hanya jawaban terakhir yang menimpa tampilan; yang sebelumnya sudah usang.
        if (pending.current === 1) dispatch({ type: 'replace', items: cart.items })
        const message = rejected.join(' ')
        setSyncError(message)
        return message
      } catch (e) {
        if (isAbort(e)) return ''
        // Perubahan tetap ada di IndexedDB; tandai agar dikirim ulang.
        if (user !== null) await markWaiting(user)
        // 401 ditangani global (logout otomatis).
        if (e instanceof ApiError && e.status === 401) return ''
        if (isUnreachable(e)) {
          if (epoch.current === mine) {
            fetched.current = true // salinan lokal adalah data terbaik yang ada
            setSyncError(navigator.onLine ? (e as ApiError).message : '')
          }
          return ''
        }
        const message = e instanceof ApiError ? e.message : 'Could not save your cart.'
        if (epoch.current === mine) {
          setSyncError(message)
          // Perubahan tadi mungkin tidak diterapkan server: kembalikan tampilan ke kondisi server.
          try {
            const cart = await api.getCart()
            if (epoch.current === mine && pending.current === 1) dispatch({ type: 'replace', items: cart.items })
          } catch {
            // server tidak terjangkau: biarkan tampilan sementara; pesan error sudah tampil
          }
        }
        return message
      } finally {
        pending.current -= 1
      }
    })
    queue.current = run
    return run
  }, [dispatch])

  // Muat keranjang saat user login/berganti; kosongkan saat logout.
  useEffect(() => {
    epoch.current += 1
    const mine = epoch.current
    owner.current = null
    fetched.current = false
    dispatch({ type: 'replace', items: [] })
    setSyncError('')
    if (userId === null) {
      setLoaded(true)
      return
    }
    setLoaded(false)
    void (async () => {
      const saved = await dbGet<{ items: CartItem[] }>('carts', userId).catch(() => undefined)
      if (epoch.current !== mine) return
      // Tampilkan salinan lokal dulu, lalu timpa dengan data server bila terjangkau.
      owner.current = userId
      dispatch({ type: 'replace', items: saved?.items ?? [] })
      await enqueue(() => api.getCart())
      if (epoch.current === mine) setLoaded(true)
    })()
  }, [userId, enqueue, dispatch])

  // Simpan jumlah AKHIR ke IndexedDB SEBELUM dikirim: tidak hilang bila tab ditutup
  // di tengah jalan, dan mengirim ulang tidak menggandakan isi.
  const save = useCallback(
    (itemId: number, quantity: number, title?: string): Promise<string> => {
      const user = owner.current
      if (user === null) return Promise.resolve('')
      const name = title ?? current.current.find((i) => i.item.id === itemId)?.item.title ?? `Item #${itemId}`
      // Bila IndexedDB tidak tersedia, kirim langsung.
      const stored = queueCart(user, itemId, name, quantity).catch(async () => {
        if (quantity > 0) await api.setCartQuantity(itemId, quantity)
        else await api.removeFromCart(itemId)
      })
      return enqueue(async () => {
        await stored
        return api.getCart()
      })
    },
    [enqueue],
  )

  const addItem = useCallback(
    (item: Item) => {
      dispatch({ type: 'add', item })
      // Sebelum isi server diketahui, biarkan server yang menjumlahkan.
      if (!fetched.current) return enqueue(() => api.addToCart(item.id, 1))
      const quantity = current.current.find((i) => i.item.id === item.id)?.quantity
      return quantity ? save(item.id, quantity, item.title) : Promise.resolve('')
    },
    [enqueue, dispatch, save],
  )
  const setQuantity = useCallback(
    (itemId: number, quantity: number) => {
      const q = Math.max(1, Math.min(Math.floor(quantity) || 1, MAX_QUANTITY))
      dispatch({ type: 'setQuantity', itemId, quantity: q })
      void save(itemId, q)
    },
    [dispatch, save],
  )
  const removeItem = useCallback(
    (itemId: number) => {
      void save(itemId, 0)
      dispatch({ type: 'remove', itemId })
    },
    [dispatch, save],
  )
  const limitStock = useCallback(
    (itemId: number, stock: number) => {
      dispatch({ type: 'limit', itemId, stock })
      void save(itemId, Math.max(0, stock))
    },
    [dispatch, save],
  )
  const refresh = useCallback(() => enqueue(() => api.getCart()), [enqueue])
  const clear = useCallback(() => {
    dispatch({ type: 'replace', items: [] })
    void enqueue(() => api.getCart())
  }, [enqueue, dispatch])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
      totalPrice: items.reduce((sum, i) => sum + i.item.price * i.quantity, 0),
      loading: !loaded,
      syncError,
      addItem,
      setQuantity,
      removeItem,
      limitStock,
      refresh,
      clear,
    }),
    [items, loaded, syncError, addItem, setQuantity, removeItem, limitStock, refresh, clear],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart harus dipakai di dalam <CartProvider>')
  return ctx
}
