import { Link } from 'react-router-dom'
import type { Item } from '../lib/api'
import { formatRupiah } from '../lib/format'
import AddToCartButton from './AddToCartButton'
import CategoryBadge from './CategoryBadge'

export function ItemPhoto({ item, className = 'h-48' }: { item: Item; className?: string }) {
  return item.photo_url ? (
    <img src={item.photo_url} alt={item.title} loading="lazy" className={`w-full ${className} object-cover rounded-md`} />
  ) : (
    <div className={`w-full ${className} rounded-md bg-gray-200 flex items-center justify-center text-gray-700`}>
      No image
    </div>
  )
}

export default function ProductCard({ product: item }: { product: Item }) {
  const soldOut = item.stock < 1

  return (
    <article className="bg-white p-4 rounded-lg shadow-md flex flex-col">
      <Link to={`/items/${item.id}`} tabIndex={-1} aria-hidden="true" className="block">
        <ItemPhoto item={item} />
      </Link>
      <h2 className="text-lg font-semibold mt-2 break-words">
        <Link to={`/items/${item.id}`} className="hover:text-blue-700 hover:underline">
          {item.title}
        </Link>
      </h2>
      <p className="text-gray-600">{formatRupiah(item.price)}</p>
      <div className="mt-1">
        <CategoryBadge item={item} />
      </div>
      <p className="text-xs text-gray-600 mt-1">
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
          <AddToCartButton item={item} />
        )}
      </div>
    </article>
  )
}
