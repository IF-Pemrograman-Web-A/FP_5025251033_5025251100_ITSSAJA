import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <div className="p-5 space-y-3">
      <h1 className="text-2xl md:text-4xl font-bold text-blue-800">Page not found</h1>
      <Link to="/" className="text-blue-700 hover:underline">
        Back to Home
      </Link>
    </div>
  )
}
