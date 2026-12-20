import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import SortSelect from '../components/SortSelect'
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
  const [sort, setSort] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const list = useItemList('feed', { q, sort, page })

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <h1 className="w-full text-xl md:text-2xl font-bold text-blue-800">
        {q ? `Results for "${q}"` : 'All products'}
      </h1>
      <SortSelect
        value={sort}
        onChange={(s) => {
          setSort(s)
          setPage(1)
        }}
      />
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
