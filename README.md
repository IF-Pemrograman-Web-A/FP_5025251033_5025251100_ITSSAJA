# ITSSaja

E-commerce platform initially build by ITS student to solve ITS student commercial problems.

Final Project Pemrograman Web (kelas A), NRP 5025251033 & 5025251100.

## Struktur

```
frontend/            React + Vite + TypeScript + Tailwind CSS v4
backend/             Go (Gin + GORM + PostgreSQL + JWT)
docker-compose.yml   PostgreSQL untuk development
```

## Menjalankan (development)

Butuh Node.js 20.19+ / 22.12+, Go 1.25+, dan Docker.

```bash
# 1. Database
docker compose up -d

# 2. Backend  (http://localhost:8080)
cd backend
cp .env.example .env          # lalu isi JWT_SECRET: openssl rand -hex 32
go mod tidy                   # pertama kali saja (membuat go.sum)
go run ./cmd/server           # tabel dibuat otomatis saat start

# 3. Frontend (http://localhost:5173), terminal lain
cd frontend
npm install
npm run dev
```

Request `/api/*` dari frontend (termasuk foto di `/api/uploads/*`) diteruskan ke backend oleh proxy Vite.

Tes: `cd backend && go test ./...`

Tes integrasi (butuh PostgreSQL; dilewati bila variabel kosong, pakai database sementara karena tes menulis data):
`TEST_DATABASE_URL='postgres://itssaja:itssaja@localhost:15432/itssaja_test?sslmode=disable' go test ./internal/handler/`

## API

Semua respons JSON. Error: `{"error": "..."}`; validasi gagal (422): `{"error": "validation failed", "fields": {"price": "..."}}`.
Token dikirim lewat header `Authorization: Bearer <token>`.

| Method | Path | Login | Keterangan |
|---|---|---|---|
| GET | `/api/health` | – | Cek server + database |
| POST | `/api/auth/register` | – | JSON `{name, username, password, phone}` → `{token, user}` |
| POST | `/api/auth/login` | – | JSON `{username, password}` → `{token, user}` |
| GET | `/api/me` | ✔ | Data user yang login |
| GET | `/api/categories` | – | Daftar kategori `[{value, label}]` untuk dropdown |
| GET | `/api/items` | opsional | Feed Home. Query: `q`, `category` (slug), `sort` (`newest`, `price-asc`, `price-desc`, `name-asc`, `name-desc`), `page`, `limit` (maks 50). **Bila login, item milik sendiri tidak ikut tampil.** |
| GET | `/api/items/:id` | opsional | Detail item |
| GET | `/api/me/items` | ✔ | Halaman My Items: item milik user yang login (query sama, termasuk `category`) |
| POST | `/api/items` | ✔ | Tambah item. `multipart/form-data`: `title`, `description`, `category` (**wajib**), `price`, `stock`, `photo` (opsional; JPEG/PNG/WebP maks 5 MB) |
| PUT | `/api/items/:id` | ✔ pemilik | Ubah item (field sama; `photo` mengganti, `remove_photo=true` menghapus foto) |
| DELETE | `/api/items/:id` | ✔ pemilik | Hapus item beserta fotonya (riwayat order tetap ada) |
| GET | `/api/me/cart` | ✔ | Keranjang saya → `{items: [{item, quantity}]}`. `item` berisi harga dan stok **terkini** |
| POST | `/api/me/cart/items` | ✔ | JSON `{item_id, quantity?}` (default 1): **menambah** jumlah, dipotong ke stok. 409 bila item sendiri / habis / keranjang penuh (50 item berbeda) |
| PUT | `/api/me/cart/items/:itemId` | ✔ | JSON `{quantity}`: **mengganti** jumlah (dipotong ke stok; baris dibuat bila belum ada) |
| DELETE | `/api/me/cart/items/:itemId` | ✔ | Hapus satu baris (idempotent) |
| DELETE | `/api/me/cart` | ✔ | Kosongkan keranjang |
| POST | `/api/orders` | ✔ | Checkout. JSON `{payment_method, items: [{item_id, quantity}]}` → `201 {orders: [...]}` (satu order per penjual). Stok dikurangi atomik dan baris yang dipesan keluar dari keranjang (satu transaksi); bila ada baris yang gagal, **tidak ada** yang tersimpan dan respons 409 memuat `problems` per item |
| GET | `/api/me/orders` | ✔ | Pembelian saya. Query: `status`, `page`, `limit` |
| GET | `/api/me/sales` | ✔ | Pesanan masuk ke saya sebagai penjual (query sama) |
| GET | `/api/orders/:id` | ✔ pembeli/penjual | Detail order (peserta lain mendapat 404) |
| PATCH | `/api/orders/:id/status` | ✔ pembeli/penjual | JSON `{status}`: `completed` (hanya penjual) atau `cancelled` (pembeli atau penjual; stok dikembalikan). Hanya dari `pending` |

Bentuk item:

```json
{ "id": 1, "title": "...", "description": "...", "photo_url": "/api/uploads/ab12.png",
  "category": "electronics", "category_label": "Electronics & Gadgets",
  "price": 85000, "stock": 3, "is_owner": false,
  "seller": { "id": 2, "name": "Budi" }, "created_at": "..." }
```

`is_owner` adalah "status" item: dihitung backend untuk setiap request (apakah `seller_id` = user yang login), bukan kolom database.

### Kategori

- Satu barang punya **satu** kategori, dipilih dari daftar tetap (dropdown). Daftarnya ada di `backend/internal/model/category.go`; menambah kategori cukup menambah satu baris di sana (tanpa migrasi), dan frontend mengambilnya dari `GET /api/categories`.
- `category` wajib saat membuat/mengubah item (422 bila kosong atau tidak dikenal). Item yang dibuat sebelum fitur ini otomatis masuk `others` ("Others").
- Slug: `books-stationery`, `electronics`, `lab-tools`, `fashion`, `food-drinks`, `dorm-home`, `vehicles`, `hobbies-sports`, `merch-tickets`, `services`, `others`.

### Keranjang

- Disimpan di database (tabel `cart_items`, unik per user+item), jadi bertahan saat refresh dan sama di semua browser/perangkat user itu.
- Hanya `(user, item, jumlah)` yang disimpan; judul, harga, dan stok selalu dibaca dari tabel `items`, jadi tidak pernah basi. Baris ikut terhapus bila item dihapus.
- Keranjang **bukan reservasi stok**. Jumlah dipotong ke stok saat ditambah, tetapi stok baru dikurangi saat checkout, yang memeriksa ulang semuanya.
- Setiap perubahan mengembalikan keranjang lengkap; frontend mengirim perubahan berurutan (antrean) agar klik cepat tidak saling menimpa.

### Order

- Metode pembayaran (`bank-transfer`, `qris`, `cod`) hanya **dicatat**; tidak ada integrasi pembayaran. Pembeli dan penjual menyelesaikannya langsung.
- Nomor HP lawan transaksi hanya muncul di dalam order (`counterparty.phone`, untuk tombol WhatsApp) dan disembunyikan bila order dibatalkan.
- Judul dan harga disalin ke order saat dibuat, jadi riwayat tetap benar walau item diubah/dihapus (`item_id` menjadi `null`).
- Status: `pending` → `completed` (oleh penjual) atau `cancelled` (stok kembali).
- Kode 409 checkout: `problems[].reason` = `not_found` | `own_item` | `insufficient_stock` (+ `available`).

## Status

- [x] Frontend: Home, Search, Cart, Login, Register, About
- [x] Backend: auth (register, login, JWT) dan CRUD item dengan upload foto
- [x] Frontend terhubung ke API (login/register, Home, Search, My Items, tambah/edit/hapus item)
- [x] Halaman detail item (`/items/:id`)
- [x] Checkout, order (pembeli & penjual), pembatalan dengan pengembalian stok (`/orders`)
- [x] Kategori per barang (dropdown di form, filter di Home/Search/My Items, lencana di kartu)
- [x] Keranjang persisten di database
## Alur pembayaran (simulasi)
`pending` → `paid` (pembeli; stok berkurang) → `completed` (penjual). Batal dari `paid` mengembalikan stok.
Filter harga: `GET /api/items?min_price=&max_price=`. Deploy: `RENDER.md`.

## Youtube Link
[klik disini](https://youtu.be/nbu2tgagczs)

## ERD
```mermaid
erDiagram
  users ||--o{ items : sells
  users ||--o{ orders : "buys / sells"
  users ||--o{ cart_items : has
  items ||--o{ cart_items : in
  orders ||--o{ order_items : contains
  items |o--o{ order_items : snapshot
```
