import { createContext, useContext, useMemo, useReducer, type ReactNode } from 'react'
import type { Product } from '../data/products'

export interface CartItem {
  product: Product
  quantity: number
}

type Action =
  | { type: 'add'; product: Product }
  | { type: 'setQuantity'; productId: number; quantity: number }
  | { type: 'remove'; productId: number }

function reducer(items: CartItem[], action: Action): CartItem[] {
  switch (action.type) {
    case 'add': {
      const existing = items.find((i) => i.product.id === action.product.id)
      if (existing) {
        return items.map((i) =>
          i.product.id === action.product.id ? { ...i, quantity: i.quantity + 1 } : i,
        )
      }
      return [...items, { product: action.product, quantity: 1 }]
    }
    case 'setQuantity':
      return items.map((i) =>
        i.product.id === action.productId ? { ...i, quantity: Math.max(1, action.quantity) } : i,
      )
    case 'remove':
      return items.filter((i) => i.product.id !== action.productId)
  }
}

interface CartContextValue {
  items: CartItem[]
  totalItems: number
  totalPrice: number
  addItem: (product: Product) => void
  setQuantity: (productId: number, quantity: number) => void
  removeItem: (productId: number) => void
}

const CartContext = createContext<CartContextValue | null>(null)

// Keranjang masih disimpan di memori. Pada Tahap 5 diganti endpoint cart di backend.
export function CartProvider({ children }: { children: ReactNode }) {
  const [items, dispatch] = useReducer(reducer, [])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems: items.reduce((sum, i) => sum + i.quantity, 0),
      totalPrice: items.reduce((sum, i) => sum + i.product.price * i.quantity, 0),
      addItem: (product) => dispatch({ type: 'add', product }),
      setQuantity: (productId, quantity) => dispatch({ type: 'setQuantity', productId, quantity }),
      removeItem: (productId) => dispatch({ type: 'remove', productId }),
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
