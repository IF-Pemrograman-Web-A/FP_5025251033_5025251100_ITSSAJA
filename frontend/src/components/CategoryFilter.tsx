import CategorySelect from './CategorySelect'

interface CategoryFilterProps {
  value: string
  onChange: (value: string) => void
}

export default function CategoryFilter({ value, onChange }: CategoryFilterProps) {
  return (
    <div className="flex gap-2 items-center">
      <label htmlFor="category-filter" className="rounded-md bg-white/80 px-2 py-1">
        Category:
      </label>
      <CategorySelect
        id="category-filter"
        value={value}
        onChange={onChange}
        emptyLabel="All categories"
        className="border border-gray-300 rounded-md p-2 bg-white max-w-[14rem]"
      />
    </div>
  )
}
