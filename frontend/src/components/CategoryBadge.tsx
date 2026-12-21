import type { Item } from '../lib/api'

export default function CategoryBadge({ item }: { item: Pick<Item, 'category_label'> }) {
  return (
    <span className="inline-block max-w-full truncate rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">
      {item.category_label}
    </span>
  )
}
