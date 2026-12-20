import type { Item } from '../lib/api'
import ProductCard from './ProductCard'

export default function ProductGrid({ products, dimmed = false }: { products: Item[]; dimmed?: boolean }) {
  if (products.length === 0) {
    return <p className="w-full rounded-lg bg-white/85 p-6 text-center text-gray-700 shadow-md">No products found.</p>
  }

  return (
    <div
      aria-busy={dimmed}
      className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 w-full py-5 transition-opacity ${dimmed ? 'opacity-60' : ''}`}
    >
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  )
}
