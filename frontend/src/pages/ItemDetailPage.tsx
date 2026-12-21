import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, ApiError, isAbort, type Item } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import AddToCartButton from '../components/AddToCartButton'
import { ItemPhoto } from '../components/ProductCard'
import CategoryBadge from '../components/CategoryBadge'

type State =
  | { status: 'loading' }
  | { status: 'ok'; item: Item }
  | { status: 'error'; message: string; notFound: boolean }

export default function ItemDetailPage() {
  const { id } = useParams()
  const { user, ready } = useAuth()
  const { items } = useCart()
  const userId = user?.id ?? null
  const [state, setState] = useState<State>({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)

  // Muat ulang saat id atau user berubah (is_owner bergantung pada siapa yang login).
  useEffect(() => {
    if (!ready || !id) return
    const ac = new AbortController()
    setState({ status: 'loading' })
    api
      .getItem(id, ac.signal)
      .then((item) => setState({ status: 'ok', item }))
      .catch((e) => {
        if (isAbort(e)) return
        const notFound = e instanceof ApiError && e.status === 404
        setState({
          status: 'error',
          notFound,
          message: notFound ? 'This item does not exist (it may have been removed).' : e instanceof ApiError ? e.message : 'Something went wrong.',
        })
      })
    return () => ac.abort()
  }, [ready, id, userId, reloadKey])

  if (state.status === 'loading') {
    return (
      <p role="status" className="m-3 md:m-5 rounded-lg bg-white/85 p-6 text-center text-gray-700 shadow-md">
        Loading...
      </p>
    )
  }
  if (state.status === 'error') {
    return (
      <div role="alert" className="m-3 md:m-5 rounded-lg bg-white/90 p-6 text-center shadow-md">
        <p className={state.notFound ? 'text-gray-700' : 'text-red-700'}>{state.message}</p>
        {!state.notFound && (
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="mt-2 text-blue-700 hover:underline">
            Try again
          </button>
        )}
        <Link to="/" className="mt-2 block text-blue-700 hover:underline">
          Back to Home
        </Link>
      </div>
    )
  }

  const { item } = state
  const soldOut = item.stock < 1
  const inCart = items.find((i) => i.item.id === item.id)?.quantity ?? 0

  return (
    <div className="p-3 md:p-5 w-full min-w-0">
      <Link to="/" className="inline-block mb-3 text-blue-700 hover:underline">
        &larr; Back to Home
      </Link>
      <article className="bg-white rounded-lg shadow-md p-4 md:p-6 grid gap-5 md:grid-cols-2">
        <ItemPhoto item={item} className="h-64 md:h-96" />
        <div className="min-w-0 flex flex-col gap-2">
          <h1 className="text-2xl md:text-3xl font-bold text-blue-800 break-words">{item.title}</h1>
          <div>
            <CategoryBadge item={item} />
          </div>
          <p className="text-2xl font-semibold">{formatRupiah(item.price)}</p>
          <p className="text-sm text-gray-600">
            {soldOut ? 'Sold out' : `Stock: ${item.stock}`} &middot; Sold by {item.seller.name}
          </p>
          {item.description ? (
            <p className="mt-2 text-gray-700 whitespace-pre-line break-words">{item.description}</p>
          ) : (
            <p className="mt-2 text-gray-600 italic">No description.</p>
          )}
          <div className="mt-auto pt-4 space-y-2">
            {item.is_owner ? (
              <>
                <p className="text-sm text-gray-600">This is your item.</p>
                <Link
                  to={`/my-items/${item.id}/edit`}
                  className="block text-center bg-blue-600 hover:bg-blue-800 text-white font-bold py-2 px-4 rounded-md"
                >
                  Edit item
                </Link>
              </>
            ) : (
              <>
                <AddToCartButton item={item} />
                {inCart > 0 && (
                  <p role="status" className="text-sm text-gray-600">
                    In your cart: {inCart} &middot;{' '}
                    <Link to="/cart" className="text-blue-700 hover:underline">
                      View cart
                    </Link>
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}
