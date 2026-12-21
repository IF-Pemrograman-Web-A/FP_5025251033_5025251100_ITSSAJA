import type { ReactNode } from 'react'

/** Baris kontrol di atas daftar item (filter kategori, urutan). Membungkus ke baris baru di layar sempit. */
export default function ListToolbar({ children }: { children: ReactNode }) {
  return <div className="w-full flex flex-wrap justify-end items-center gap-x-4 gap-y-2">{children}</div>
}
