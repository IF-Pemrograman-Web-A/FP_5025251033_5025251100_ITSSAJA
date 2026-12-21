import { startTransition, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

interface HeaderProps {
  menuOpen: boolean
  onToggleMenu: () => void
}

export default function Header({ menuOpen, onToggleMenu }: HeaderProps) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') ?? '')
  const { totalItems } = useCart()
  const { user, ready, logout } = useAuth()

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
  }

  return (
    <header className="fixed top-0 inset-x-0 backdrop-blur-md bg-white/40 z-50">
      <div className="flex justify-between items-center gap-3 px-3 md:px-4 h-16 w-full">
        <button
          type="button"
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
          onClick={onToggleMenu}
          className="md:hidden p-2 rounded-md hover:bg-blue-100"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <Link to="/" className="text-2xl md:text-4xl font-bold text-blue-800 shrink-0">
          ITSSaja
        </Link>

        <form onSubmit={handleSubmit} role="search" className="flex-1 min-w-0">
          <input
            type="search"
            aria-label="Search products"
            placeholder="Search..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="border border-gray-300 rounded-md p-2 w-full bg-white/70"
          />
        </form>

        <Link
          to="/cart"
          aria-label={`Cart, ${totalItems} item`}
          data-testid="header-cart"
          className="md:hidden relative p-2 rounded-md hover:bg-blue-100"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l3-8H5.4M7 13L5.4 5M7 13l-2 4h12M9 21a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z" />
          </svg>
          {totalItems > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-blue-700 text-white text-xs font-bold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">
              {totalItems}
            </span>
          )}
        </Link>

        {user ? (
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline max-w-32 truncate font-semibold text-blue-800" title={user.name}>
              {user.name}
            </span>
            <button
              type="button"
              onClick={() =>
                // Satu transisi: pindah ke Home dan keluar dirender bersamaan, sehingga rute terlindungi
                // (mis. /my-items) tidak sempat mengalihkan ke /login lebih dulu.
                startTransition(() => {
                  navigate('/')
                  logout()
                })
              }
              className="bg-gray-500 hover:bg-gray-700 text-white font-bold py-2 px-3 md:px-4 rounded-2xl"
            >
              Logout
            </button>
          </div>
        ) : (
          // Selama sesi tersimpan dipulihkan, jangan berkedip menampilkan tombol Login.
          ready && (
            <Link
              to="/login"
              className="bg-blue-600 hover:bg-blue-800 text-white font-bold py-2 px-3 md:px-4 rounded-2xl"
            >
              Login
            </Link>
          )
        )}
      </div>
    </header>
  )
}
