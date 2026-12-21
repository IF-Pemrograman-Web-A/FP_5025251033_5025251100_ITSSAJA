import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import OrderCard from '../components/OrderCard'
import Pagination from '../components/Pagination'
import ListStatus from '../components/ListStatus'
import { ORDER_PAGE_SIZE, useOrderList } from '../lib/useOrderList'

type Tab = 'buyer' | 'seller'

const tabs: { value: Tab; label: string }[] = [
  { value: 'buyer', label: 'My purchases' },
  { value: 'seller', label: 'Sales' },
]

export default function OrdersPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('tab') === 'seller' ? 'seller' : 'buyer'
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [tab])
  const list = useOrderList(tab, page)

  // Banner "order dibuat" dikirim lewat state navigasi dari checkout; tampilkan sekali lalu bersihkan,
  // agar tidak muncul lagi setelah halaman dimuat ulang.
  const [placed] = useState<number>(() => (location.state as { placed?: number } | null)?.placed ?? 0)
  useEffect(() => {
    if (placed) navigate(location.pathname, { replace: true, state: null })
  }, [placed, navigate, location.pathname])

  // Setelah pembatalan/penyelesaian mengosongkan halaman terakhir, mundur satu halaman.
  const shown = list.data
  useEffect(() => {
    if (list.status === 'ok' && shown && shown.data.length === 0 && shown.page > 1) setPage(shown.page - 1)
  }, [list.status, shown])

  return (
    <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
      <h1 className="w-full text-2xl md:text-4xl font-bold text-blue-800">Orders</h1>

      {placed > 0 && (
        <p role="status" className="w-full rounded-lg bg-green-100 p-3 text-green-900 shadow-md">
          {placed === 1 ? 'Your order has been placed.' : `Your ${placed} orders have been placed (one per seller).`} Chat
          the seller to arrange payment and delivery.
        </p>
      )}

      <div role="group" aria-label="Order lists" className="w-full flex gap-2">
        {tabs.map((t) => (
          <button
            key={t.value}
            type="button"
            aria-pressed={tab === t.value}
            onClick={() => {
              setParams(t.value === 'seller' ? { tab: 'seller' } : {}, { replace: true })
            }}
            className={`rounded-md px-4 py-2 font-bold ${
              tab === t.value ? 'bg-blue-600 text-white' : 'bg-white/85 text-blue-800 hover:bg-blue-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ListStatus
        loading={list.status === 'loading'}
        hasData={list.data !== null}
        error={list.status === 'error' ? list.message : undefined}
        onRetry={list.reload}
      />

      {shown && shown.data.length === 0 && list.status === 'ok' && shown.page === 1 && (
        <div className="w-full rounded-lg bg-white/85 p-6 text-center text-gray-700 shadow-md">
          {tab === 'buyer' ? (
            <>
              <p>You haven't bought anything yet.</p>
              <Link to="/" className="inline-block mt-3 text-blue-700 hover:underline">
                Browse products
              </Link>
            </>
          ) : (
            <p>No one has ordered your items yet.</p>
          )}
        </div>
      )}

      {shown && shown.data.length > 0 && (
        <>
          <div aria-busy={list.status === 'loading'} className={`w-full space-y-4 py-3 ${list.status === 'loading' ? 'opacity-60' : ''}`}>
            {shown.data.map((order) => (
              <OrderCard key={order.id} order={order} onChanged={list.reload} />
            ))}
          </div>
          <Pagination page={shown.page} limit={ORDER_PAGE_SIZE} total={shown.total} onChange={setPage} />
        </>
      )}
    </div>
  )
}
