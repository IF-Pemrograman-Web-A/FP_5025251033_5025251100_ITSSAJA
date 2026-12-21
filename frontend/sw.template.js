// Service worker ITSSaja. __VERSION__ dan __PRECACHE__ diisi saat build (vite.config.ts).
const SHELL = 'itssaja-shell-__VERSION__'
const API = 'itssaja-api' // dihapus aplikasi saat login/logout agar data antar-akun tidak tercampur
const PHOTOS = 'itssaja-photos'
const PRECACHE = __PRECACHE__

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('itssaja-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function networkFirst(request, cacheName, fallbackUrl) {
  try {
    const res = await fetch(request)
    if (res.ok && cacheName) (await caches.open(cacheName)).put(request, res.clone())
    if (![502, 503, 504].includes(res.status)) return res
    return (await caches.match(fallbackUrl ?? request, { ignoreVary: true })) ?? res
  } catch (err) {
    const cached = await caches.match(fallbackUrl ?? request, { ignoreVary: true })
    if (cached) return cached
    throw err
  }
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request, { ignoreVary: true })
  if (cached) return cached
  const res = await fetch(request)
  if (res.ok && cacheName) (await caches.open(cacheName)).put(request, res.clone())
  return res
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/api/')) {
    // Keranjang punya salinan sendiri di IndexedDB; jangan dijawab dari cache.
    if (url.pathname.startsWith('/api/me/cart') || url.pathname === '/api/health') return
    if (url.pathname.startsWith('/api/uploads/')) e.respondWith(cacheFirst(request, PHOTOS))
    else e.respondWith(networkFirst(request, API))
  } else if (request.mode === 'navigate') {
    e.respondWith(networkFirst(request, null, '/'))
  } else {
    e.respondWith(cacheFirst(request, null))
  }
})
