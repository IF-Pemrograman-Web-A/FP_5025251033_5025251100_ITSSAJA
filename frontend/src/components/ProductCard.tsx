import type { Product } from '../data/products'
import { formatRupiah } from '../lib/format'
import { useCart } from '../context/CartContext'

export default function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart()

  return (
    <article className="bg-white p-4 rounded-lg shadow-md flex flex-col">
      {product.imageUrl ? (
        <img src={product.imageUrl} alt={product.name} className="w-full h-48 object-cover rounded-md" />
      ) : (
        <div className="w-full h-48 rounded-md bg-gray-200 flex items-center justify-center text-gray-400">
          No image
        </div>
      )}
      <h2 className="text-lg font-semibold mt-2">{product.name}</h2>
      <p className="text-gray-600">{formatRupiah(product.price)}</p>
      <button
        type="button"
        onClick={() => addItem(product)}
        className="mt-3 bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md"
      >
        Add to cart
      </button>
    </article>
  )
}
