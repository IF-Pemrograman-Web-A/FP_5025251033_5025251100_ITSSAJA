import type { Product } from '../data/products'

export type SortKey = 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc'

export const sortOptions: { value: SortKey; label: string }[] = [
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'name-asc', label: 'Name: A-Z' },
  { value: 'name-desc', label: 'Name: Z-A' },
]

export function sortProducts(list: Product[], sort: SortKey): Product[] {
  const sorted = [...list]
  switch (sort) {
    case 'price-asc':
      return sorted.sort((a, b) => a.price - b.price)
    case 'price-desc':
      return sorted.sort((a, b) => b.price - a.price)
    case 'name-asc':
      return sorted.sort((a, b) => a.name.localeCompare(b.name, 'id'))
    case 'name-desc':
      return sorted.sort((a, b) => b.name.localeCompare(a.name, 'id'))
  }
}
