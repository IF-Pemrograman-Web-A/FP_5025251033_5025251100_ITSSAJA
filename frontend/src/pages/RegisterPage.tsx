import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import FormField from '../components/FormField'

export default function RegisterPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setMessage({ kind: 'error', text: 'Passwords do not match.' })
      return
    }
    // TODO Tahap 3: POST /api/auth/register.
    setMessage({ kind: 'info', text: 'Register belum terhubung ke backend.' })
  }

  return (
    <div className="flex flex-row justify-center items-center min-h-[calc(100vh-4rem)] p-3">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center">Register</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Username" id="username" type="text" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <FormField label="Password" id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <FormField label="Re-type Password" id="confirm-password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <div className="text-sm">
            <Link to="/login" className="text-blue-500 hover:underline">
              Already have an account? Login
            </Link>
          </div>
          {message && (
            <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${message.kind === 'error' ? 'text-red-600' : 'text-gray-600'}`}>
              {message.text}
            </p>
          )}
          <button type="submit" className="w-full bg-blue-500 hover:bg-blue-700 text-white font-bold my-3 py-2 px-4 rounded-md">
            Register
          </button>
        </form>
      </div>
    </div>
  )
}
