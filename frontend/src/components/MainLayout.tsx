import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header'
import Sidebar from './Sidebar'

export default function MainLayout() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()

  // Tutup menu mobile setiap kali pindah halaman (dari sidebar maupun header).
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  // Menggantikan listener resize di script.js: menu mobile ditutup saat layar >= 768px.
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
      <Header menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main className="pt-16 md:pl-64">
        <Outlet />
      </main>
    </div>
  )
}
