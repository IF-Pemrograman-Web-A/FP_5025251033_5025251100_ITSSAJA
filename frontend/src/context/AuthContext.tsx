import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { invalidateCategories } from '../lib/categories'
import { api, getToken, isAbort, isUnreachable, setToken, setUnauthorizedHandler, type RegisterInput, type User } from '../lib/api'

interface AuthContextValue {
  user: User | null
  ready: boolean
  login: (username: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
}

// Salinan user agar sesi tetap dikenali saat aplikasi dibuka offline.
const USER_KEY = 'itssaja.user'

function rememberUser(user: User | null) {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user))
    else localStorage.removeItem(USER_KEY)
  } catch {
    // storage tidak tersedia
  }
}

function rememberedUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') as User | null
  } catch {
    return null
  }
}

// Data yang di-cache service worker bisa berbeda per akun: buang saat akun berganti.
async function dropAccountCache() {
  await globalThis.caches?.delete('itssaja-api')
  invalidateCategories()
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => getToken() === null)

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    rememberUser(null)
    void dropAccountCache()
  }, [])

  // Token kedaluwarsa/ditolak di request mana pun -> keluar otomatis.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  // Pulihkan sesi dari token tersimpan.
  useEffect(() => {
    if (getToken() === null) return
    const ac = new AbortController()
    api
      .me(ac.signal)
      .then((u) => {
        rememberUser(u)
        setUser(u)
      })
      .catch((e) => {
        if (!isAbort(e)) setUser(isUnreachable(e) ? rememberedUser() : null) // 401 sudah ditangani handler di atas
      })
      .finally(() => {
        if (!ac.signal.aborted) setReady(true)
      })
    return () => ac.abort()
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password)
    setToken(res.token)
    await dropAccountCache()
    rememberUser(res.user)
    setUser(res.user)
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const res = await api.register(input)
    setToken(res.token)
    await dropAccountCache()
    rememberUser(res.user)
    setUser(res.user)
  }, [])

  const value = useMemo(() => ({ user, ready, login, register, logout }), [user, ready, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return ctx
}
