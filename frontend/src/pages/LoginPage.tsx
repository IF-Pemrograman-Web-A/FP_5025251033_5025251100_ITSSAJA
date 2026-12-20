import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import FormField from '../components/FormField'

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    // TODO Tahap 3: POST /api/auth/login, simpan JWT, redirect ke Home.
    setNotice('Login belum terhubung ke backend.')
  }

  return (
    <div className="flex flex-row justify-center items-center min-h-[calc(100vh-4rem)] p-3">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center">Login</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Username" id="username" type="text" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} />
          <FormField label="Password" id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="text-sm">
            <Link to="/register" className="text-blue-500 hover:underline">
              Don't have an account? Register
            </Link>
          </div>
          {notice && <p role="status" className="text-sm text-gray-600">{notice}</p>}
          <button type="submit" className="w-full bg-blue-500 hover:bg-blue-700 text-white font-bold my-3 py-2 px-4 rounded-md">
            Login
          </button>
        </form>
      </div>
    </div>
  )
}
