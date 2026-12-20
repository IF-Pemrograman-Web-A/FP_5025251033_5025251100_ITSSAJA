// DATA SEMENTARA: akan diganti respons API (GET /api/products, GET /api/categories) pada Tahap 4.

export interface Category {
  id: string
  name: string
}

export interface Product {
  id: number
  name: string
  price: number // dalam Rupiah, bilangan bulat
  categoryId: string
  imageUrl?: string
}

export const categories: Category[] = [
  { id: 'buku', name: 'Buku & Alat Tulis' },
  { id: 'elektronik', name: 'Elektronik' },
  { id: 'fashion', name: 'Fashion' },
  { id: 'makanan', name: 'Makanan & Minuman' },
  { id: 'kos', name: 'Kos & Perabot' },
  { id: 'jasa', name: 'Jasa' },
  { id: 'lainnya', name: 'Lainnya' },
]

export const products: Product[] = [
  { id: 1, name: 'Kalkulator Scientific', price: 150000, categoryId: 'elektronik' },
  { id: 2, name: 'Buku Kalkulus Jilid 1', price: 85000, categoryId: 'buku' },
  { id: 3, name: 'Jaket Angkatan', price: 175000, categoryId: 'fashion' },
  { id: 4, name: 'Nasi Ayam Geprek', price: 15000, categoryId: 'makanan' },
  { id: 5, name: 'Lampu Belajar LED', price: 65000, categoryId: 'kos' },
  { id: 6, name: 'Jasa Cetak & Jilid', price: 10000, categoryId: 'jasa' },
  { id: 7, name: 'Flashdisk 64 GB', price: 70000, categoryId: 'elektronik' },
  { id: 8, name: 'Totebag Kampus', price: 45000, categoryId: 'lainnya' },
]
