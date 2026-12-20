import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, getToken, isAbort, setToken, setUnauthorizedHandler, type RegisterInput, type User } from '../lib/api'

interface AuthContextValue {
  user: User | null
  ready: boolean
  login: (username: string, password: string) => Promise<void>
  register: (input: RegisterInput) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(() => getToken() === null)

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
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
      .then(setUser)
      .catch((e) => {
        if (!isAbort(e)) setUser(null) // 401 sudah ditangani handler di atas
      })
      .finally(() => {
        if (!ac.signal.aborted) setReady(true)
      })
    return () => ac.abort()
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.login(username, password)
    setToken(res.token)
    setUser(res.user)
  }, [])

  const register = useCallback(async (input: RegisterInput) => {
    const res = await api.register(input)
    setToken(res.token)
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
