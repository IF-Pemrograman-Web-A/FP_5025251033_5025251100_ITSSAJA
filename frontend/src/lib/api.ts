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

export type PaymentMethod = 'bank-transfer' | 'qris' | 'cod'
export type OrderStatus = 'pending' | 'completed' | 'cancelled'

export interface OrderLine {
  item_id: number | null // null bila item sudah dihapus penjual
  title: string
  price: number
  quantity: number
  subtotal: number
}

export interface Counterparty {
  id: number
  name: string
  phone?: string // hanya ada selama order belum dibatalkan
}

export interface Order {
  id: number
  status: OrderStatus
  payment_method: PaymentMethod
  total: number
  role: 'buyer' | 'seller' // peran user yang login di order ini
  counterparty: Counterparty // penjual bila role = buyer, pembeli bila role = seller
  items: OrderLine[]
  created_at: string
  updated_at: string
}

export interface OrderPage {
  data: Order[]
  page: number
  limit: number
  total: number
}

/** Alasan satu baris keranjang ditolak saat checkout (HTTP 409). */
export interface OrderProblem {
  item_id: number
  title?: string
  reason: 'not_found' | 'own_item' | 'insufficient_stock'
  available: number
}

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
  problems: OrderProblem[]

  constructor(status: number, message: string, fields: FieldErrors = {}, problems: OrderProblem[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields
    this.problems = problems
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
    const p = (payload ?? {}) as { error?: string; fields?: FieldErrors; problems?: OrderProblem[] }
    // 401 pada /auth/* berarti kredensial salah, bukan sesi habis.
    if (res.status === 401 && sentToken && sentToken === currentToken && !path.startsWith('/auth/')) {
      onUnauthorized?.()
    }
    throw new ApiError(res.status, p.error ?? `Request failed (${res.status})`, p.fields ?? {}, p.problems ?? [])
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

  // Checkout: satu order per penjual. 409 membawa ApiError.problems per baris keranjang.
  createOrders: (paymentMethod: PaymentMethod, lines: { item_id: number; quantity: number }[]) =>
    request<{ orders: Order[] }>('/orders', {
      method: 'POST',
      json: { payment_method: paymentMethod, items: lines },
    }).then((r) => r.orders),
  // 'buyer' = pembelian saya (/me/orders), 'seller' = pesanan masuk ke saya (/me/sales)
  listOrders: (role: 'buyer' | 'seller', params: Pick<ListParams, 'page' | 'limit'>, signal?: AbortSignal) =>
    request<OrderPage>(`${role === 'buyer' ? '/me/orders' : '/me/sales'}${listQuery(params)}`, { signal }),
  setOrderStatus: (id: number, status: 'completed' | 'cancelled') =>
    request<{ order: Order }>(`/orders/${id}/status`, { method: 'PATCH', json: { status } }).then((r) => r.order),
}
