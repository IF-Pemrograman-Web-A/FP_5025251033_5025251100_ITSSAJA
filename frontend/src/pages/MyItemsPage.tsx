import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import MyItemCard from '../components/MyItemCard'
import SortSelect from '../components/SortSelect'
import Pagination from '../components/Pagination'
import ListStatus from '../components/ListStatus'
import { PAGE_SIZE, useItemList } from '../lib/useItemList'
import type { SortKey } from '../lib/api'

export default function MyItemsPage() {
  const [sort, setSort] = useState<SortKey>('newest')
  const [page, setPage] = useState(1)
  const list = useItemList('mine', { sort, page })

  // Setelah menghapus item terakhir di halaman ini, mundur satu halaman.
  const shown = list.data
  useEffect(() => {
    if (list.status === 'ok' && shown && shown.data.length === 0 && shown.page > 1) setPage(shown.page - 1)
  }, [list.status, shown])

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl md:text-4xl font-bold text-blue-800">My Items</h1>
        <Link to="/my-items/new" className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md">
          + Add item
        </Link>
      </div>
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
      {shown && shown.data.length === 0 && list.status === 'ok' && shown.page === 1 && (
        <div className="w-full rounded-lg bg-white/85 p-6 text-center text-gray-700 shadow-md">
          <p>You haven't listed anything yet.</p>
          <Link to="/my-items/new" className="inline-block mt-3 text-blue-600 hover:underline">
            Add your first item
          </Link>
        </div>
      )}
      {shown && shown.data.length > 0 && (
        <>
          <div
            aria-busy={list.status === 'loading'}
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6 w-full py-5 ${list.status === 'loading' ? 'opacity-60' : ''}`}
          >
            {shown.data.map((item) => (
              <MyItemCard key={item.id} item={item} onDeleted={list.reload} />
            ))}
          </div>
          <Pagination page={shown.page} limit={PAGE_SIZE} total={shown.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
