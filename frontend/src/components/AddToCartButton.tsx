import { useLocation, useNavigate } from 'react-router-dom'
import type { Item } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

/** Tombol "Add to cart" untuk item milik orang lain (dipakai kartu produk dan halaman detail). */
export default function AddToCartButton({ item }: { item: Item }) {
  const { user } = useAuth()
  const { addItem, items } = useCart()
  const navigate = useNavigate()
  const location = useLocation()

  const soldOut = item.stock < 1
  const inCart = items.find((i) => i.item.id === item.id)?.quantity ?? 0
  const maxedOut = !soldOut && inCart >= item.stock

  function handleAdd() {
    if (!user) {
      // Add to cart butuh login; kembali ke halaman ini setelah masuk.
      navigate('/login', { state: { from: location.pathname + location.search } })
      return
    }
    addItem(item)
  }

  return (
    <button
      type="button"
      disabled={soldOut || maxedOut}
      onClick={handleAdd}
      className="w-full bg-blue-500 hover:bg-blue-700 disabled:bg-gray-400 disabled:hover:bg-gray-400 text-white font-bold py-2 px-4 rounded-md"
    >
      {soldOut ? 'Sold out' : maxedOut ? 'Max stock in cart' : 'Add to cart'}
    </button>
  )
}
