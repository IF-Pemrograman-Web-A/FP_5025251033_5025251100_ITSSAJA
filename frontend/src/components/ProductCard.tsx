import { Link, useLocation, useNavigate } from 'react-router-dom'
import type { Item } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

export function ItemPhoto({ item }: { item: Item }) {
  return item.photo_url ? (
    <img src={item.photo_url} alt={item.title} loading="lazy" className="w-full h-48 object-cover rounded-md" />
  ) : (
    <div className="w-full h-48 rounded-md bg-gray-200 flex items-center justify-center text-gray-400">No image</div>
  )
}

export default function ProductCard({ product: item }: { product: Item }) {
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
    <article className="bg-white p-4 rounded-lg shadow-md flex flex-col">
      <ItemPhoto item={item} />
      <h2 className="text-lg font-semibold mt-2 break-words">{item.title}</h2>
      <p className="text-gray-600">{formatRupiah(item.price)}</p>
      <p className="text-xs text-gray-500 mt-1">
        {soldOut ? 'Sold out' : `Stock: ${item.stock}`} &middot; Sold by {item.seller.name}
      </p>
      {item.description && <p className="text-sm text-gray-600 mt-2 line-clamp-3 break-words">{item.description}</p>}
      <div className="mt-auto pt-3">
        {item.is_owner ? (
          <Link
            to="/my-items"
            className="block text-center bg-gray-500 hover:bg-gray-700 text-white font-bold py-2 px-4 rounded-md"
          >
            Manage in My Items
          </Link>
        ) : (
          <button
            type="button"
            disabled={soldOut || maxedOut}
            onClick={handleAdd}
            className="w-full bg-blue-500 hover:bg-blue-700 disabled:bg-gray-400 disabled:hover:bg-gray-400 text-white font-bold py-2 px-4 rounded-md"
          >
            {soldOut ? 'Sold out' : maxedOut ? 'Max stock in cart' : 'Add to cart'}
          </button>
        )}
      </div>
    </article>
  )
}
