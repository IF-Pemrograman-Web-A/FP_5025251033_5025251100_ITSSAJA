import type { SortKey } from '../lib/api'
import { sortOptions } from '../lib/products'

interface SortSelectProps {
  value: SortKey
  onChange: (value: SortKey) => void
}

export default function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <div className="w-full flex justify-end gap-2 items-center">
      <label htmlFor="sort" className="rounded-md bg-white/80 px-2 py-1">Sort by:</label>
      <select
        id="sort"
        value={value}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="border border-gray-300 rounded-md p-2 bg-white"
      >
        {sortOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}
