import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, isAbort, type OrderPage } from './api'
import { useAuth } from '../context/AuthContext'

export const ORDER_PAGE_SIZE = 10

type State =
  | { status: 'loading'; data: OrderPage | null }
  | { status: 'ok'; data: OrderPage }
  | { status: 'error'; data: OrderPage | null; message: string }

/** Daftar order: 'buyer' = pembelian saya, 'seller' = pesanan masuk ke saya. */
export function useOrderList(role: 'buyer' | 'seller', page: number) {
  const { user, ready } = useAuth()
  const userId = user?.id ?? null
  const [state, setState] = useState<State>({ status: 'loading', data: null })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!ready || userId === null) return
    const ac = new AbortController()
    // Ganti tab = daftar lain: jangan tampilkan data tab sebelumnya selagi memuat.
    setState((s) => ({ status: 'loading', data: s.data && s.data.data[0]?.role === role ? s.data : null }))
    api
      .listOrders(role, { page, limit: ORDER_PAGE_SIZE }, ac.signal)
      .then((data) => setState({ status: 'ok', data }))
      .catch((e) => {
        if (isAbort(e)) return
        const message = e instanceof ApiError ? e.message : 'Something went wrong.'
        setState((s) => ({ status: 'error', data: s.data, message }))
      })
    return () => ac.abort()
  }, [ready, userId, role, page, reloadKey])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])
  return { ...state, reload }
}
