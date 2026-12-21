import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SortSelect from '../components/SortSelect'
import CategoryFilter from '../components/CategoryFilter'
import ListToolbar from '../components/ListToolbar'
import ProductGrid from '../components/ProductGrid'
import Pagination from '../components/Pagination'
import ListStatus from '../components/ListStatus'
import { PAGE_SIZE, useItemList } from '../lib/useItemList'
import type { SortKey } from '../lib/api'

export default function SearchPage() {
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  // key={q}: kata kunci baru memulai dari halaman 1 dengan urutan bawaan.
  return <SearchResults key={q} q={q} />
}

function SearchResults({ q }: { q: string }) {
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const [price, setPrice] = useState({ min: '', max: '' })
  const list = useItemList('feed', { q, category, sort, page, minPrice: price.min, maxPrice: price.max })

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <h1 className="w-full text-xl md:text-2xl font-bold text-blue-800">
        {q ? `Results for "${q}"` : 'All products'}
      </h1>
      <ListToolbar>
        {(['min', 'max'] as const).map((k) => (
          <label key={k} className="text-sm">
            {k === 'min' ? 'Min price' : 'Max price'}{' '}
            <input
              type="number"
              min={0}
              value={price[k]}
              onChange={(e) => {
                setPrice({ ...price, [k]: e.target.value })
                setPage(1)
              }}
              className="w-28 rounded-md border border-gray-400 bg-white px-2 py-1"
            />
          </label>
        ))}
        <CategoryFilter
          value={category}
          onChange={(c) => {
            setCategory(c)
            setPage(1)
          }}
        />
        <SortSelect
          value={sort}
          onChange={(s) => {
            setSort(s)
            setPage(1)
          }}
        />
      </ListToolbar>
      <ListStatus
        loading={list.status === 'loading'}
        hasData={list.data !== null}
        error={list.status === 'error' ? list.message : undefined}
        onRetry={list.reload}
      />
      {list.data && (
        <>
          <ProductGrid products={list.data.data} dimmed={list.status === 'loading'} />
          <Pagination page={list.data.page} limit={PAGE_SIZE} total={list.data.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
