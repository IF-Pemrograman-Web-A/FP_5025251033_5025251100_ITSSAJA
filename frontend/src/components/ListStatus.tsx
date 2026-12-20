interface ListStatusProps {
  loading: boolean
  hasData: boolean
  error?: string
  onRetry: () => void
}

/** Pesan muat/gagal untuk daftar item; kosong bila data sudah ada dan tidak ada galat. */
export default function ListStatus({ loading, hasData, error, onRetry }: ListStatusProps) {
  if (error) {
    return (
      <div role="alert" className="w-full rounded-lg bg-white/90 p-4 text-center shadow-md">
        <p className="text-red-600">{error}</p>
        <button type="button" onClick={onRetry} className="mt-2 text-blue-600 hover:underline">
          Try again
        </button>
      </div>
    )
  }
  if (loading && !hasData) {
    return (
      <p role="status" className="w-full rounded-lg bg-white/85 p-6 text-center text-gray-700 shadow-md">
        Loading...
      </p>
    )
  }
  return null
}
