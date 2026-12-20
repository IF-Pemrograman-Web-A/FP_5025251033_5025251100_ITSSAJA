import { useMemo, useState } from 'react'
import Banner from '../components/Banner'
import CategoryList from '../components/CategoryList'
import SortSelect from '../components/SortSelect'
import ProductGrid from '../components/ProductGrid'
import { categories, products } from '../data/products'
import { sortProducts, type SortKey } from '../lib/products'

export default function HomePage() {
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [sort, setSort] = useState<SortKey>('price-asc')

  const visible = useMemo(() => {
    const filtered = categoryId ? products.filter((p) => p.categoryId === categoryId) : products
    return sortProducts(filtered, sort)
  }, [categoryId, sort])

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <Banner />
      <CategoryList categories={categories} selectedId={categoryId} onSelect={setCategoryId} />
      <SortSelect value={sort} onChange={setSort} />
      <ProductGrid products={visible} />
    </div>
  )
}
