import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, isAbort, type ItemPage, type ListParams } from './api'
import { useAuth } from '../context/AuthContext'

export const PAGE_SIZE = 12

type State =
  | { status: 'loading'; data: ItemPage | null }
  | { status: 'ok'; data: ItemPage }
  | { status: 'error'; data: ItemPage | null; message: string }

/**
 * Mengambil daftar item. source 'feed' = GET /api/items (item milik sendiri disembunyikan bila login),
 * 'mine' = GET /api/me/items. Mengambil ulang saat parameter berubah atau user berganti (login/logout),
 * dan menunggu sesi tersimpan selesai dipulihkan agar tidak fetch dua kali.
 */
export function useItemList(source: 'feed' | 'mine', { q, category, sort, page, minPrice, maxPrice }: Omit<ListParams, 'limit'>) {
  const { user, ready } = useAuth()
  const userId = user?.id ?? null
  const [state, setState] = useState<State>({ status: 'loading', data: null })
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!ready) return
    const ac = new AbortController()
    setState((s) => ({ status: 'loading', data: s.data }))
    const fetcher = source === 'mine' ? api.listMyItems : api.listItems
    fetcher({ q, category, sort, page, minPrice, maxPrice, limit: PAGE_SIZE }, ac.signal)
      .then((data) => setState({ status: 'ok', data }))
      .catch((e) => {
        if (isAbort(e)) return
        const message = e instanceof ApiError ? e.message : 'Something went wrong.'
        setState((s) => ({ status: 'error', data: s.data, message }))
      })
    return () => ac.abort()
  }, [ready, userId, source, q, category, sort, page, minPrice, maxPrice, reloadKey])

  const reload = useCallback(() => setReloadKey((k) => k + 1), [])
  return { ...state, reload }
}
