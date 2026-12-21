import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { discard, flushProducts, isWaiting, useOnline, useOutbox, type ProductEntry } from '../lib/outbox'

export const SYNCED = 'itssaja:synced'

/** Bilah status offline + pengirim antrean: saat tersambung lagi, saat dibuka, dan berkala. */
export default function SyncStatus() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const { refresh } = useCart()
  const online = useOnline()
  const pending = useOutbox(userId)
  const [message, setMessage] = useState('')

  const failed = pending.filter((e): e is ProductEntry => e.kind === 'product' && !!e.error)
  const waiting = pending.filter(isWaiting).length

  const sync = useCallback(async () => {
    if (userId === null) return
    await refresh() // mengirim antrean keranjang lebih dulu
    const sent = await flushProducts(userId)
    if (sent > 0) {
      setMessage(`${sent} product(s) created offline have been uploaded.`)
      window.dispatchEvent(new Event(SYNCED))
    }
  }, [userId, refresh])

  useEffect(() => {
    if (!online || waiting === 0) return
    void sync()
    // navigator.onLine bisa true walau server belum terjangkau: coba lagi berkala.
    const t = window.setInterval(() => void sync(), 15_000)
    return () => window.clearInterval(t)
  }, [online, waiting, sync])

  // Melayang di bawah agar kemunculannya tidak menggeser tombol yang sedang diklik.
  return (
    <div className="fixed bottom-0 right-0 z-20 max-h-[50vh] w-full overflow-y-auto px-3 pb-3 md:max-w-md">
      <div role="status">
        {!online && (
          <p className="mt-3 rounded-lg bg-yellow-100 p-3 text-sm text-yellow-900 shadow-md">
            You are offline. Pages you opened before stay available; cart changes and new products are saved on this device.
          </p>
        )}
        {message && online && <p className="mt-3 rounded-lg bg-green-100 p-3 text-sm text-green-900 shadow-md">{message}</p>}
      </div>
      {waiting > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-white p-3 text-sm shadow-md">
          <span>{waiting} change(s) waiting to sync.</span>
          <button type="button" disabled={!online} onClick={() => void sync()} className="rounded-md bg-blue-600 px-3 py-1 font-bold text-white hover:bg-blue-800 disabled:opacity-50">
            Sync now
          </button>
        </div>
      )}
      {failed.map((e) => (
        <div key={e.key} role="alert" className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-red-100 p-3 text-sm text-red-900 shadow-md">
          <span>
            Could not upload “{e.fields.title}”: {e.error}
          </span>
          <button type="button" onClick={() => void discard(e.key)} className="rounded-md bg-red-700 px-3 py-1 font-bold text-white">
            Discard
          </button>
        </div>
      ))}
    </div>
  )
}
