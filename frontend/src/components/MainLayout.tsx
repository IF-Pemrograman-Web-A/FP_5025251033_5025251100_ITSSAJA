import { useCallback, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'
import SyncStatus from './SyncStatus'

const titles: [RegExp, string][] = [
  [/^\/$/, 'Home'],
  [/^\/search/, 'Search'],
  [/^\/items\//, 'Product detail'],
  [/^\/cart/, 'Cart'],
  [/^\/login/, 'Login'],
  [/^\/register/, 'Register'],
  [/^\/about/, 'About'],
  [/^\/my-items\/new/, 'Add product'],
  [/^\/my-items\/\d+/, 'Edit product'],
  [/^\/my-items/, 'My products'],
  [/^\/categories/, 'Categories'],
  [/^\/orders/, 'Orders'],
]

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const firstPath = useRef(pathname)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  // Setiap pindah halaman: tutup menu, ganti judul, dan pindahkan fokus ke konten (pembaca layar).
  useEffect(() => {
    setMenuOpen(false)
    document.title = `${titles.find(([re]) => re.test(pathname))?.[1] ?? 'Page not found'} · ITSSaja`
    if (firstPath.current !== pathname) {
      firstPath.current = ''
      mainRef.current?.focus({ preventScroll: true })
    }
  }, [pathname])

  // Menu mobile ditutup saat layar >= 768px.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMenuOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return (
    <div className="font-mono bg-gray-200 min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-white focus:p-3">
        Skip to content
      </a>
      <Header menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <Sidebar open={menuOpen} onClose={closeMenu} />
      <main id="main" ref={mainRef} tabIndex={-1} className="pt-16 pb-24 md:pl-64 outline-none">
        <SyncStatus />
        <Outlet />
      </main>
    </div>
  )
}
