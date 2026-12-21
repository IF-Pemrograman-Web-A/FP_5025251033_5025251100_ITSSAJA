import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { api, ApiError, type OrderProblem, type PaymentMethod } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { useOnline, useOutbox } from '../lib/outbox'
import { paymentLabels } from '../components/OrderCard'

const paymentMethods = (Object.keys(paymentLabels) as PaymentMethod[]).map((value) => ({
  value,
  label: paymentLabels[value],
}))

export default function CartPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { items, totalPrice, loading, syncError, setQuantity, removeItem, limitStock, refresh, clear } = useCart()
  const online = useOnline()
  const unsynced = useOutbox(user?.id ?? null).some((e) => e.kind === 'cart' && e.waiting)
  const [payment, setPayment] = useState<PaymentMethod>(paymentMethods[0].value)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notices, setNotices] = useState<string[]>([])

  // Keranjang tersimpan di server dan bisa berubah di tempat lain (stok terjual, harga diubah,
  // perangkat lain): ambil yang terbaru setiap halaman ini dibuka.
  useEffect(() => {
    if (user) void refresh()
  }, [user, refresh])

  // Baris yang tidak bisa di-checkout apa adanya: barang habis atau jumlah melebihi stok terkini.
  const problemLines = items.filter((i) => i.quantity > i.item.stock)

  // Server menolak sebagian baris (stok berubah, item dihapus, dsb.): sesuaikan keranjang
  // dan jelaskan per item, supaya pembeli bisa mencoba lagi tanpa menebak.
  function applyProblems(problems: OrderProblem[]) {
    const messages: string[] = []
    for (const p of problems) {
      const title = items.find((i) => i.item.id === p.item_id)?.item.title ?? p.title ?? `Item #${p.item_id}`
      if (p.reason === 'insufficient_stock') {
        limitStock(p.item_id, p.available)
        messages.push(
          p.available < 1
            ? `${title} is sold out and was removed from your cart.`
            : `${title}: only ${p.available} left, your quantity was adjusted.`,
        )
      } else {
        removeItem(p.item_id)
        messages.push(
          p.reason === 'own_item'
            ? `${title} is your own item and was removed from your cart.`
            : `${title} is no longer available and was removed from your cart.`,
        )
      }
    }
    setNotices(messages)
  }

  async function handleCheckout() {
    setSubmitting(true)
    setError('')
    setNotices([])
    try {
      const orders = await api.createOrders(
        payment,
        items.map((i) => ({ item_id: i.item.id, quantity: i.quantity })),
      )
      clear()
      navigate('/orders', { state: { placed: orders.length } })
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.problems.length > 0) {
        applyProblems(e.problems)
      } else if (e instanceof ApiError && e.status !== 401) {
        // 401 ditangani global (logout otomatis); selebihnya tampilkan pesan server.
        setError(e.fields.items ?? e.fields.payment_method ?? e.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col justify-start">
      <h1 className="text-2xl md:text-4xl font-bold text-blue-800 shrink-0 p-5">Cart Items:</h1>

      <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
        {notices.length > 0 && (
          <div role="alert" className="w-full rounded-lg bg-yellow-100 p-3 text-yellow-900 shadow-md">
            <p className="font-semibold">Your cart was updated. Please review it and try again.</p>
            <ul className="mt-1 list-disc pl-5 text-sm">
              {notices.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}

        {syncError && (
          <p role="alert" className="w-full rounded-lg bg-red-100 p-3 text-sm text-red-800 shadow-md">
            {syncError}
          </p>
        )}

        {!user ? (
          <div className="bg-white p-6 rounded-lg shadow-md w-full text-center text-gray-600">
            <p>Log in to use your cart. It is saved to your account.</p>
            <Link to="/login" state={{ from: '/cart' }} className="inline-block mt-3 text-blue-700 hover:underline">
              Log in
            </Link>
          </div>
        ) : loading && items.length === 0 ? (
          <p role="status" className="bg-white p-6 rounded-lg shadow-md w-full text-center text-gray-600">
            Loading your cart...
          </p>
        ) : items.length === 0 ? (
          <div className="bg-white p-6 rounded-lg shadow-md w-full text-center text-gray-600">
            <p>Your cart is empty.</p>
            <Link to="/" className="inline-block mt-3 text-blue-700 hover:underline">
              Browse products
            </Link>
          </div>
        ) : (
          <>
            {items.map(({ item, quantity }) => (
              <div key={item.id} className="bg-white p-4 rounded-lg shadow-md w-full">
                <h2 className="text-lg font-semibold mb-2">
                  <Link to={`/items/${item.id}`} className="hover:text-blue-700 hover:underline">
                    {item.title}
                  </Link>
                </h2>
                <p className="text-gray-600 mb-2">
                  Price: {formatRupiah(item.price)} &times; {quantity} = {formatRupiah(item.price * quantity)}
                </p>
                {quantity > item.stock && (
                  <p role="alert" className="mb-2 text-sm font-medium text-yellow-800">
                    {item.stock < 1 ? 'This item is sold out.' : `Only ${item.stock} left in stock.`}
                  </p>
                )}
                <div className="flex justify-end items-center">
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="bg-red-600 hover:bg-red-800 text-white font-bold py-1 px-3 rounded-md"
                  >
                    Remove
                  </button>
                  <button
                    type="button"
                    aria-label={`Decrease quantity of ${item.title}`}
                    disabled={quantity <= 1}
                    onClick={() => setQuantity(item.id, quantity - 1)}
                    className="bg-gray-500 hover:bg-gray-700 disabled:opacity-40 disabled:hover:bg-gray-500 text-white font-bold py-1 px-3 rounded-md ml-2"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={item.stock}
                    value={quantity}
                    aria-label={`Quantity of ${item.title}`}
                    onChange={(e) => setQuantity(item.id, Number(e.target.value) || 1)}
                    className="border border-gray-300 rounded-md p-1 ml-2 w-16 bg-white"
                  />
                  <button
                    type="button"
                    aria-label={`Increase quantity of ${item.title}`}
                    disabled={quantity >= item.stock}
                    onClick={() => setQuantity(item.id, quantity + 1)}
                    className="bg-gray-500 hover:bg-gray-700 disabled:opacity-40 disabled:hover:bg-gray-500 text-white font-bold py-1 px-3 rounded-md ml-2"
                  >
                    +
                  </button>
                </div>
              </div>
            ))}

            <div className="w-full rounded-lg bg-white/85 p-4 shadow-md">
              <div className="mb-6">
                <label htmlFor="payment" className="block text-lg font-semibold mb-2">Payment Method:</label>
                <select
                  id="payment"
                  value={payment}
                  onChange={(e) => setPayment(e.target.value as PaymentMethod)}
                  className="border border-gray-300 rounded-md p-2 bg-white"
                >
                  {paymentMethods.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-sm text-gray-600">
                  ITSSaja does not process payments. Your choice is sent to the seller, and you settle payment and
                  delivery with them directly.
                </p>
              </div>

              <h2 className="text-lg font-semibold mb-2">Information:</h2>
              <p className="text-gray-600 mb-2">Total Price: {formatRupiah(totalPrice)}</p>

              {error && (
                <p role="alert" className="mb-2 text-sm text-red-700">
                  {error}
                </p>
              )}
              {problemLines.length > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-yellow-100 p-3 text-sm text-yellow-900">
                  <span>Some items exceed the available stock. Adjust them to continue.</span>
                  <button
                    type="button"
                    onClick={() => problemLines.forEach((i) => limitStock(i.item.id, i.item.stock))}
                    className="rounded-md bg-yellow-700 px-3 py-1 font-bold text-white hover:bg-yellow-800"
                  >
                    Adjust automatically
                  </button>
                </div>
              )}
              {(!online || unsynced) && (
                <p className="mb-2 text-sm text-yellow-900">Checkout needs a connection and a synced cart.</p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={submitting || !user || problemLines.length > 0 || !online || unsynced}
                  onClick={handleCheckout}
                  className="bg-blue-600 hover:bg-blue-800 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-md"
                >
                  {submitting ? 'Placing order...' : 'Proceed to Checkout'}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
