// Klien tipis untuk backend ITSSaja. Semua path diawali /api (diteruskan proxy Vite saat dev).

export interface User {
  id: number
  name: string
  username: string
  phone: string
  created_at: string
}

export interface Seller {
  id: number
  name: string
}

export interface Item {
  id: number
  title: string
  description: string
  photo_url: string // '' bila tidak ada foto
  price: number // Rupiah, bilangan bulat
  stock: number
  is_owner: boolean // "status": true bila item milik user yang sedang login
  seller: Seller
  created_at: string
}

export interface ItemPage {
  data: Item[]
  page: number
  limit: number
  total: number
}

export type FieldErrors = Record<string, string>

export type SortKey = 'newest' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'

export interface ListParams {
  q?: string
  sort?: SortKey
  page?: number
  limit?: number
}

export interface RegisterInput {
  name: string
  username: string
  phone: string
  password: string
}

export class ApiError extends Error {
  status: number // 0 = server tidak terjangkau
  fields: FieldErrors

  constructor(status: number, message: string, fields: FieldErrors = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
  }
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

// ---------- token ----------

const TOKEN_KEY = 'itssaja.token'

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null // mis. mode privat yang memblokir storage
  }
}

let currentToken: string | null = readStoredToken()
let onUnauthorized: (() => void) | null = null

export const getToken = () => currentToken

export function setToken(token: string | null) {
  currentToken = token
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // storage tidak tersedia: sesi hanya hidup selama tab terbuka
  }
}

/** Dipanggil bila request yang membawa token dijawab 401 (token kedaluwarsa/ditolak). */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn
}

// ---------- request ----------

interface RequestOptions {
  method?: string
  json?: unknown
  form?: FormData
  signal?: AbortSignal
}

async function request<T>(path: string, { method = 'GET', json, form, signal }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const sentToken = currentToken
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`

  let body: BodyInit | undefined
  if (form) {
    body = form // Content-Type (beserta boundary) diisi browser
  } else if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  }

  let res: Response
  try {
    res = await fetch(`/api${path}`, { method, headers, body, signal })
  } catch (e) {
    if (isAbort(e)) throw e
    throw new ApiError(0, 'Cannot reach the server. Please check your connection and try again.')
  }

  if (res.status === 204) return undefined as T

  let payload: unknown = null
  try {
    payload = await res.json()
  } catch {
    // body kosong atau bukan JSON
  }

  if (!res.ok) {
    const p = (payload ?? {}) as { error?: string; fields?: FieldErrors }
    // 401 pada /auth/* berarti kredensial salah, bukan sesi habis.
    if (res.status === 401 && sentToken && sentToken === currentToken && !path.startsWith('/auth/')) {
      onUnauthorized?.()
    }
    throw new ApiError(res.status, p.error ?? `Request failed (${res.status})`, p.fields ?? {})
  }
  return payload as T
}

function listQuery({ q, sort, page, limit }: ListParams): string {
  const sp = new URLSearchParams()
  if (q) sp.set('q', q)
  if (sort) sp.set('sort', sort)
  if (page) sp.set('page', String(page))
  if (limit) sp.set('limit', String(limit))
  const s = sp.toString()
  return s ? `?${s}` : ''
}

// ---------- endpoint ----------

interface AuthResponse {
  token: string
  user: User
}

export const api = {
  register: (input: RegisterInput) => request<AuthResponse>('/auth/register', { method: 'POST', json: input }),
  login: (username: string, password: string) =>
    request<AuthResponse>('/auth/login', { method: 'POST', json: { username, password } }),
  me: (signal?: AbortSignal) => request<{ user: User }>('/me', { signal }).then((r) => r.user),

  listItems: (params: ListParams, signal?: AbortSignal) =>
    request<ItemPage>(`/items${listQuery(params)}`, { signal }),
  listMyItems: (params: ListParams, signal?: AbortSignal) =>
    request<ItemPage>(`/me/items${listQuery(params)}`, { signal }),
  getItem: (id: number | string, signal?: AbortSignal) =>
    request<{ item: Item }>(`/items/${id}`, { signal }).then((r) => r.item),
  createItem: (form: FormData) =>
    request<{ item: Item }>('/items', { method: 'POST', form }).then((r) => r.item),
  updateItem: (id: number, form: FormData) =>
    request<{ item: Item }>(`/items/${id}`, { method: 'PUT', form }).then((r) => r.item),
  deleteItem: (id: number) => request<void>(`/items/${id}`, { method: 'DELETE' }),
}
