import { NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

interface SidebarProps {
  open: boolean
  onClose: () => void
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block w-full text-left rounded-md p-2 hover:bg-blue-100 ${isActive ? 'bg-blue-100 font-bold text-blue-800' : ''}`

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { totalItems } = useCart()
  const { user } = useAuth()

  return (
    <>
      {/* Backdrop hanya muncul di mobile saat menu terbuka */}
      <div
        onClick={onClose}
        className={`fixed inset-0 bg-black/30 z-30 md:hidden ${open ? '' : 'hidden'}`}
      />

      <aside
        id="sidebar"
        className={`fixed top-16 bottom-0 left-0 z-40 w-64 p-5 space-y-5 overflow-y-auto backdrop-blur-md bg-white/80 md:bg-white/40 flex flex-col items-start md:translate-x-0 transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <nav className="w-full space-y-5" aria-label="Main">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/about" className={linkClass}>
            About
          </NavLink>
          {user && (
            <NavLink to="/my-items" className={linkClass}>
              My Items
            </NavLink>
          )}
          {user && (
            <NavLink to="/orders" className={linkClass}>
              Orders
            </NavLink>
          )}
          <NavLink to="/cart" className={linkClass}>
            Cart{totalItems > 0 ? ` (${totalItems})` : ''}
          </NavLink>
        </nav>
      </aside>
    </>
  )
}
