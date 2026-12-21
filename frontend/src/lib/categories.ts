import { useEffect, useState } from 'react'
import { api, type Category } from './api'

// Daftar kategori berasal dari server dan dipakai bersama oleh semua dropdown.
// Salinan di localStorage dipakai bila server tidak terjangkau (form produk offline).
const STORE_KEY = 'itssaja.categories'
const CHANGED = 'itssaja:categories'
let cached: Promise<Category[]> | null = null

function loadCategories(): Promise<Category[]> {
  cached ??= api.listCategories().then(
    (list) => {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(list))
      } catch {
        // storage tidak tersedia
      }
      return list
    },
    (e) => {
      cached = null // gagal: jangan di-cache, agar percobaan berikutnya bisa berhasil
      const saved = localStorage.getItem(STORE_KEY)
      if (saved) return JSON.parse(saved) as Category[]
      throw e
    },
  )
  return cached
}

/** Panggil setelah kategori ditambah/diubah/dihapus (atau user berganti). */
export function invalidateCategories() {
  cached = null
  window.dispatchEvent(new Event(CHANGED))
}

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const again = () => setAttempt((a) => a + 1)
    window.addEventListener(CHANGED, again)
    return () => window.removeEventListener(CHANGED, again)
  }, [])

  useEffect(() => {
    let live = true
    setFailed(false)
    loadCategories()
      .then((c) => live && setCategories(c))
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [attempt])

  return { categories, loading, failed, retry: () => setAttempt((a) => a + 1) }
}
