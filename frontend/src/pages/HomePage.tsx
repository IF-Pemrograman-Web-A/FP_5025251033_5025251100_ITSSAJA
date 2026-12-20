import { useState } from 'react'
import Banner from '../components/Banner'
import SortSelect from '../components/SortSelect'
import ProductGrid from '../components/ProductGrid'
import Pagination from '../components/Pagination'
import ListStatus from '../components/ListStatus'
import { PAGE_SIZE, useItemList } from '../lib/useItemList'
import type { SortKey } from '../lib/api'

export default function HomePage() {
  const [sort, setSort] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const list = useItemList('feed', { sort, page })

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <Banner />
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
