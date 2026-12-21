interface PaginationProps {
  page: number
  limit: number
  total: number
  onChange: (page: number) => void
}

export default function Pagination({ page, limit, total, onChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (pages <= 1) return null

  const btn =
    'rounded-md bg-blue-600 hover:bg-blue-800 disabled:bg-gray-400 disabled:hover:bg-gray-400 text-white font-bold py-2 px-4'
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pb-6">
      <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span className="rounded-md bg-white/85 px-3 py-2 text-sm">
        Page {page} of {pages}
      </span>
      <button type="button" className={btn} disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  )
}
