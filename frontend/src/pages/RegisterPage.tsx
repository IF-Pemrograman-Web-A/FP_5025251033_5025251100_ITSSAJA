import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import FormField from '../components/FormField'
import { useAuth } from '../context/AuthContext'
import { ApiError, type FieldErrors } from '../lib/api'

export default function RegisterPage() {
  const { user, register } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fields, setFields] = useState<FieldErrors>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // Register langsung membuat sesi (backend mengembalikan token), jadi cukup pindah halaman.
  if (user) return <Navigate to={from} replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== confirm) {
      setFields({ confirm: 'Passwords do not match.' })
      return
    }
    setFields({})
    setBusy(true)
    try {
      await register({ name: name.trim(), username: username.trim(), phone: phone.trim(), password })
    } catch (err) {
      if (err instanceof ApiError) {
        setFields(err.fields)
        // Pesan umum hanya bila tidak ada galat per kolom. 409 = username sudah dipakai.
        if (err.status === 409) setFields({ username: err.message })
        else if (Object.keys(err.fields).length === 0) setError(err.message)
      } else {
        setError('Something went wrong.')
      }
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-row justify-center items-center min-h-[calc(100vh-4rem)] p-3">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center">Register</h2>
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField label="Name" id="name" type="text" autoComplete="name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} error={fields.name} />
          <FormField label="Username" id="username" type="text" autoComplete="username" required maxLength={32} value={username} onChange={(e) => setUsername(e.target.value)} error={fields.username} hint="3-32 characters: letters, digits, '_' or '.'" />
          <FormField label="Phone number" id="phone" type="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} error={fields.phone} hint="e.g. 081234567890" />
          <FormField label="Password" id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} error={fields.password} hint="At least 8 characters" />
          <FormField label="Re-type Password" id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} error={fields.confirm} />
          <div className="text-sm">
            <Link to="/login" state={location.state} className="text-blue-500 hover:underline">
              Already have an account? Login
            </Link>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className="w-full bg-blue-500 hover:bg-blue-700 disabled:opacity-60 text-white font-bold my-3 py-2 px-4 rounded-md">
            {busy ? 'Creating account...' : 'Register'}
          </button>
        </form>
      </div>
    </div>
  )
}
