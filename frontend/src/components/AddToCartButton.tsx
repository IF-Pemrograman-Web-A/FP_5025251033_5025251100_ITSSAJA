import { useState } from 'react'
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
  const [error, setError] = useState('')

  const soldOut = item.stock < 1
  const inCart = items.find((i) => i.item.id === item.id)?.quantity ?? 0
  const maxedOut = !soldOut && inCart >= item.stock

  async function handleAdd() {
    if (!user) {
      // Add to cart butuh login; kembali ke halaman ini setelah masuk.
      navigate('/login', { state: { from: location.pathname + location.search } })
      return
    }
    setError('')
    // Server menjawab belakangan; bila ditolak (mis. barang baru saja habis), pesannya tampil di bawah tombol.
    setError(await addItem(item))
  }

  return (
    <div className="w-full">
      <button
        type="button"
        disabled={soldOut || maxedOut}
        onClick={handleAdd}
        className="w-full bg-blue-600 hover:bg-blue-800 disabled:bg-gray-400 disabled:hover:bg-gray-400 text-white font-bold py-2 px-4 rounded-md"
      >
        {soldOut ? 'Sold out' : maxedOut ? 'Max stock in cart' : 'Add to cart'}
      </button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
