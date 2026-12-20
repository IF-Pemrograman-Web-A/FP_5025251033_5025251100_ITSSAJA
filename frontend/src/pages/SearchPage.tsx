import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SortSelect from '../components/SortSelect'
import ProductGrid from '../components/ProductGrid'
import { products } from '../data/products'
import { sortProducts, type SortKey } from '../lib/products'

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const [sort, setSort] = useState<SortKey>('price-asc')

  const results = useMemo(() => {
    const needle = q.toLowerCase()
    const filtered = needle ? products.filter((p) => p.name.toLowerCase().includes(needle)) : products
    return sortProducts(filtered, sort)
  }, [q, sort])

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <h1 className="w-full text-xl md:text-2xl font-bold text-blue-800">
        {q ? `Results for "${q}"` : 'All products'}
      </h1>
      <SortSelect value={sort} onChange={setSort} />
      <ProductGrid products={results} />
    </div>
  )
}
