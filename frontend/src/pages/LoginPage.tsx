import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { ApiError } from '../lib/api'

export default function LoginPage() {
  const { user, login } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Sudah masuk (termasuk tepat setelah login berhasil): kembali ke halaman asal.
  if (user) return <Navigate to={from} replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(username.trim(), password)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong.')
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-row justify-center items-center min-h-[calc(100vh-4rem)] p-3">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h1 className="text-2xl font-bold mb-6 text-center">Login</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Username" id="username" type="text" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <FormField label="Password" id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="text-sm">
            <Link to="/register" state={location.state} className="text-blue-700 hover:underline">
              Don't have an account? Register
            </Link>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="w-full bg-blue-600 hover:bg-blue-800 disabled:opacity-60 text-white font-bold my-3 py-2 px-4 rounded-md">
            {busy ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  )
}
