import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { totalItems } = useCart()
  const { user } = useAuth()
  const { pathname, search } = useLocation()
  const sales = pathname === '/orders' && new URLSearchParams(search).get('tab') === 'seller'

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const link = (to: string, label: string, active = pathname === to) => (
    <li>
      <Link
        to={to}
        onClick={onClose}
        aria-current={active ? 'page' : undefined}
        className={`block w-full rounded-md p-2 hover:bg-blue-100 ${active ? 'bg-blue-100 font-bold text-blue-800' : ''}`}
      >
        {label}
      </Link>
    </li>
  )

  return (
    <>
      {/* Backdrop hanya muncul di mobile saat menu terbuka */}
      <div onClick={onClose} aria-hidden="true" className={`fixed inset-0 bg-black/30 z-30 md:hidden ${open ? '' : 'hidden'}`} />

      {/* invisible saat tertutup: tautannya tidak boleh bisa difokus di mobile */}
      <aside
        id="sidebar"
        className={`fixed top-16 bottom-0 left-0 z-40 w-64 p-5 overflow-y-auto backdrop-blur-md bg-white/90 md:bg-white/80 md:visible md:translate-x-0 transition-[translate,visibility] duration-200 ${
          open ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <nav className="w-full space-y-4" aria-label="Main">
          <ul className="space-y-1">
            {link('/', 'Home')}
            {link('/about', 'About')}
          </ul>
          <div>
            <h2 className="px-2 text-xs font-bold uppercase text-gray-700">Shopping (Buyer)</h2>
            <ul className="space-y-1">
              {link('/cart', `Cart${totalItems > 0 ? ` (${totalItems})` : ''}`)}
              {user && link('/orders', 'My purchases', pathname === '/orders' && !sales)}
            </ul>
          </div>
          {user && (
            <div>
              <h2 className="px-2 text-xs font-bold uppercase text-gray-700">My store (Admin)</h2>
              <ul className="space-y-1">
                {link('/my-items', 'Products', pathname.startsWith('/my-items'))}
                {link('/categories', 'Categories')}
                {link('/orders?tab=seller', 'Incoming orders', sales)}
              </ul>
            </div>
          )}
        </nav>
      </aside>
    </>
  )
}
