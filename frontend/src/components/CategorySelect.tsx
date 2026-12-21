import { useCategories } from '../lib/categories'

interface CategorySelectProps {
  id: string
  value: string
  onChange: (value: string) => void
  /** Teks pilihan kosong (value ''): "All categories" untuk filter, "Select a category" untuk form. */
  emptyLabel: string
  className?: string
  invalid?: boolean
  describedBy?: string
}

/** Dropdown kategori. Opsi diambil dari server (lihat lib/categories.ts). */
export default function CategorySelect({ id, value, onChange, emptyLabel, className = '', invalid, describedBy }: CategorySelectProps) {
  const { categories, loading, failed, retry } = useCategories()

  if (failed) {
    return (
      <button type="button" onClick={retry} className={`text-sm text-red-700 underline ${className}`}>
        Categories failed to load. Retry
      </button>
    )
  }
  return (
    <select
      id={id}
      name={id}
      value={value}
      disabled={loading}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      className={className}
    >
      <option value="">{loading ? 'Loading...' : emptyLabel}</option>
      {categories.map((c) => (
        <option key={c.value} value={c.value}>
          {c.label}
        </option>
      ))}
    </select>
  )
}
