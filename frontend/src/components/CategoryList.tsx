import type { Category } from '../data/products'

interface CategoryListProps {
  categories: Category[]
  selectedId: string | null
  onSelect: (id: string | null) => void
}

export default function CategoryList({ categories, selectedId, onSelect }: CategoryListProps) {
  const base = 'py-2 px-4 rounded-md whitespace-nowrap shrink-0'
  const idle = 'bg-blue-100 hover:bg-blue-200'
  const active = 'bg-blue-600 text-white hover:bg-blue-700'

  return (
    <div
      className="flex gap-2 mt-4 w-full overflow-x-auto pb-2 md:flex-wrap md:justify-center md:overflow-visible"
      role="group"
      aria-label="Categories"
    >
      <button
        type="button"
        aria-pressed={selectedId === null}
        onClick={() => onSelect(null)}
        className={`${base} ${selectedId === null ? active : idle}`}
      >
        All
      </button>
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={selectedId === c.id}
          onClick={() => onSelect(selectedId === c.id ? null : c.id)}
          className={`${base} ${selectedId === c.id ? active : idle}`}
        >
          {c.name}
        </button>
      ))}
    </div>
  )
}
