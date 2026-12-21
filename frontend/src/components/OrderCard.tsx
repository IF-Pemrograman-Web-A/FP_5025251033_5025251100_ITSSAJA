import { useState } from 'react'
import { api, ApiError, type Order, type OrderStatus, type PaymentMethod } from '../lib/api'
import { formatDateTime, formatRupiah, whatsappLink } from '../lib/format'

export const paymentLabels: Record<PaymentMethod, string> = {
  'bank-transfer': 'Bank Transfer',
  qris: 'QRIS',
  cod: 'Cash on Delivery',
}

const statusStyle: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800' },
  paid: { label: 'Paid', className: 'bg-blue-100 text-blue-800' },
  completed: { label: 'Completed', className: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Cancelled', className: 'bg-gray-200 text-gray-700' },
}

type Action = 'paid' | 'completed' | 'cancelled'

interface OrderCardProps {
  order: Order
  onChanged: () => void
}

export default function OrderCard({ order, onChanged }: OrderCardProps) {
  const [confirming, setConfirming] = useState<Action | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const isBuyer = order.role === 'buyer'
  const unpaid = order.status === 'pending'
  const open = unpaid || order.status === 'paid'
  const badge = statusStyle[order.status]
  const phone = order.counterparty.phone

  async function run(action: Action) {
    setBusy(true)
    setError('')
    try {
      await api.setOrderStatus(order.id, action)
      setConfirming(null)
      onChanged()
    } catch (e) {
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) {
        // Status sudah berubah (mis. dibatalkan pihak lain): segarkan daftar.
        onChanged()
        return
      }
      setError(e instanceof ApiError ? e.message : 'Could not update the order.')
    } finally {
      setBusy(false)
    }
  }

  const confirmText =
    confirming === 'cancelled'
      ? 'Cancel this order?'
      : confirming === 'paid'
        ? 'Simulate payment for this order?'
        : 'Mark this order as completed?'

  return (
    <article className="bg-white p-4 rounded-lg shadow-md w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Order #{order.id}</h2>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${badge.className}`}>{badge.label}</span>
      </div>
      <p className="text-sm text-gray-600">{formatDateTime(order.created_at)}</p>

      <p className="mt-2 text-gray-700">
        {isBuyer ? 'Seller' : 'Buyer'}: <span className="font-semibold">{order.counterparty.name}</span>
      </p>

      <ul className="mt-3 divide-y divide-gray-100 border-y border-gray-100">
        {order.items.map((line, i) => (
          <li key={`${line.item_id ?? 'x'}-${i}`} className="flex justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 break-words">
              {line.title} <span className="text-gray-600">&times; {line.quantity}</span>
              {line.item_id === null && <span className="ml-1 text-xs text-gray-600">(item removed)</span>}
            </span>
            <span className="shrink-0 text-gray-700">{formatRupiah(line.subtotal)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-gray-700">
        <span>Payment: {paymentLabels[order.payment_method]}</span>
        <span className="font-semibold">Total: {formatRupiah(order.total)}</span>
      </div>

      {phone && (
        <a
          href={whatsappLink(phone, `Halo, saya ingin menanyakan pesanan ITSSaja #${order.id}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block text-green-800 font-semibold hover:underline"
        >
          Chat {order.counterparty.name} on WhatsApp
        </a>
      )}

      {open && (
        <div className="mt-3 space-y-2">
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {confirming ? (
            <div role="alertdialog" aria-label={`Order #${order.id}`} className="space-y-2">
              <p className="text-sm text-gray-700">{confirmText}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(confirming)}
                  className={`flex-1 disabled:opacity-60 text-white font-bold py-2 px-3 rounded-md ${
                    confirming === 'cancelled' ? 'bg-red-600 hover:bg-red-800' : 'bg-green-700 hover:bg-green-900'
                  }`}
                >
                  {busy ? 'Saving...' : confirming === 'cancelled' ? 'Yes, cancel order' : confirming === 'paid' ? 'Yes, pay' : 'Yes, complete'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  autoFocus
                  onClick={() => setConfirming(null)}
                  className="flex-1 bg-gray-300 hover:bg-gray-400 disabled:opacity-60 font-bold py-2 px-3 rounded-md"
                >
                  Back
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              {isBuyer && unpaid && (
                <button
                  type="button"
                  onClick={() => setConfirming('paid')}
                  className="flex-1 bg-blue-700 hover:bg-blue-900 text-white font-bold py-2 px-3 rounded-md"
                >
                  Pay now
                </button>
              )}
              {!isBuyer && !unpaid && (
                <button
                  type="button"
                  onClick={() => setConfirming('completed')}
                  className="flex-1 bg-green-700 hover:bg-green-900 text-white font-bold py-2 px-3 rounded-md"
                >
                  Mark completed
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirming('cancelled')}
                className="flex-1 bg-red-600 hover:bg-red-800 text-white font-bold py-2 px-3 rounded-md"
              >
                {isBuyer ? 'Cancel order' : 'Decline'}
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
