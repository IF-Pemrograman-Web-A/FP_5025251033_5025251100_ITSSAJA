import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { Item } from '../lib/api'
import { useAuth } from './AuthContext'

export interface CartItem {
  item: Item
  quantity: number
}

type Action =
  | { type: 'add'; item: Item }
  | { type: 'setQuantity'; itemId: number; quantity: number }
  | { type: 'remove'; itemId: number }
  | { type: 'limit'; itemId: number; stock: number }
  | { type: 'clear' }

// Jumlah di keranjang tidak pernah melebihi stok yang diketahui (stok dari data item terakhir).
const clamp = (quantity: number, stock: number) => Math.max(1, Math.min(quantity, stock))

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
    case 'clear':
      return []
  }
}

interface CartContextValue {
  items: CartItem[]
  totalItems: number
  totalPrice: number
  addItem: (item: Item) => void
  setQuantity: (itemId: number, quantity: number) => void
  removeItem: (itemId: number) => void
  limitStock: (itemId: number, stock: number) => void
  clear: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

// Keranjang disimpan di memori dan milik satu user: dikosongkan saat user berganti atau logout.
// Server baru "melihat" keranjang saat checkout (POST /api/orders), yang memeriksa stok ulang.
export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [items, dispatch] = useReducer(reducer, [])

  const userId = user?.id ?? null
  useEffect(() => {
    dispatch({ type: 'clear' })
  }, [userId])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
      totalPrice: items.reduce((sum, i) => sum + i.item.price * i.quantity, 0),
      addItem: (item) => dispatch({ type: 'add', item }),
      setQuantity: (itemId, quantity) => dispatch({ type: 'setQuantity', itemId, quantity }),
      removeItem: (itemId) => dispatch({ type: 'remove', itemId }),
      limitStock: (itemId, stock) => dispatch({ type: 'limit', itemId, stock }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [items],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart harus dipakai di dalam <CartProvider>')
  return ctx
}
