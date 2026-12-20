import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { formatRupiah } from '../lib/format'

const paymentMethods = [
  { value: 'bank-transfer', label: 'Bank Transfer' },
  { value: 'qris', label: 'QRIS' },
  { value: 'cod', label: 'Cash on Delivery' },
]

export default function CartPage() {
  const { items, totalPrice, setQuantity, removeItem } = useCart()
  const [payment, setPayment] = useState(paymentMethods[0].value)

  return (
    <div className="flex flex-col justify-start">
      <h1 className="text-2xl md:text-4xl font-bold text-blue-800 shrink-0 p-5">Cart Items:</h1>

      <div className="flex flex-col justify-start items-center space-y-2 p-3 md:p-5 w-full min-w-0">
        {items.length === 0 ? (
          <div className="bg-white p-6 rounded-lg shadow-md w-full text-center text-gray-600">
            <p>Your cart is empty.</p>
            <Link to="/" className="inline-block mt-3 text-blue-600 hover:underline">
              Browse products
            </Link>
          </div>
        ) : (
          <>
            {items.map(({ item, quantity }) => (
              <div key={item.id} className="bg-white p-4 rounded-lg shadow-md w-full">
                <h2 className="text-lg font-semibold mb-2">{item.title}</h2>
                <p className="text-gray-600 mb-2">
                  Price: {formatRupiah(item.price)} &times; {quantity} = {formatRupiah(item.price * quantity)}
                </p>
                <div className="flex justify-end items-center">
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="bg-red-500 hover:bg-red-700 text-white font-bold py-1 px-3 rounded-md"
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
                <h2 className="text-lg font-semibold mb-2">Payment Method:</h2>
                <select
                  value={payment}
                  onChange={(e) => setPayment(e.target.value)}
                  className="border border-gray-300 rounded-md p-2 bg-white"
                >
                  {paymentMethods.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <h2 className="text-lg font-semibold mb-2">Information:</h2>
              <p className="text-gray-600 mb-2">Total Price: {formatRupiah(totalPrice)}</p>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled
                  title="Checkout will be available once the backend is ready"
                  className="bg-blue-500 disabled:opacity-50 text-white font-bold py-2 px-4 rounded-md"
                >
                  Proceed to Checkout
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
