import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError, type Item } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { ItemPhoto } from './ProductCard'
import CategoryBadge from './CategoryBadge'

interface MyItemCardProps {
  item: Item
  onDeleted: () => void
}

// Kartu item milik sendiri: Edit dan Delete (bukan Add to cart). Konfirmasi hapus ada di dalam kartu.
export default function MyItemCard({ item, onDeleted }: MyItemCardProps) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleDelete() {
    setBusy(true)
    setError('')
    try {
      await api.deleteItem(item.id)
      onDeleted()
    } catch (e) {
      // 404 = sudah terhapus (mis. di tab lain): anggap berhasil agar daftar disegarkan.
      if (e instanceof ApiError && e.status === 404) {
        onDeleted()
        return
      }
      setError(e instanceof ApiError ? e.message : 'Could not delete the item.')
      setBusy(false)
    }
  }

  return (
    <article className="bg-white p-4 rounded-lg shadow-md flex flex-col">
      <ItemPhoto item={item} />
      <h2 className="text-lg font-semibold mt-2 break-words">{item.title}</h2>
      <p className="text-gray-600">{formatRupiah(item.price)}</p>
      <div className="mt-1">
        <CategoryBadge item={item} />
      </div>
      <p className="text-xs text-gray-600 mt-1">{item.stock < 1 ? 'Sold out' : `Stock: ${item.stock}`}</p>
      {item.description && <p className="text-sm text-gray-600 mt-2 line-clamp-3 break-words">{item.description}</p>}

      <div className="mt-auto pt-3 space-y-2">
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {confirming ? (
          <div role="alertdialog" aria-label={`Delete ${item.title}`} className="space-y-2">
            <p className="text-sm text-gray-700">Delete this item permanently?</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleDelete}
                className="flex-1 bg-red-600 hover:bg-red-800 disabled:opacity-60 text-white font-bold py-2 px-3 rounded-md"
              >
                {busy ? 'Deleting...' : 'Yes, delete'}
              </button>
              <button
                type="button"
                disabled={busy}
                autoFocus
                onClick={() => setConfirming(false)}
                className="flex-1 bg-gray-300 hover:bg-gray-400 disabled:opacity-60 font-bold py-2 px-3 rounded-md"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Link
              to={`/my-items/${item.id}/edit`}
              className="flex-1 text-center bg-blue-600 hover:bg-blue-800 text-white font-bold py-2 px-3 rounded-md"
            >
              Edit
            </Link>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="flex-1 bg-red-600 hover:bg-red-800 text-white font-bold py-2 px-3 rounded-md"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
