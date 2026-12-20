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

## API

Semua respons JSON. Error: `{"error": "..."}`; validasi gagal (422): `{"error": "validation failed", "fields": {"price": "..."}}`.
Token dikirim lewat header `Authorization: Bearer <token>`.

| Method | Path | Login | Keterangan |
|---|---|---|---|
| GET | `/api/health` | – | Cek server + database |
| POST | `/api/auth/register` | – | JSON `{name, username, password, phone}` → `{token, user}` |
| POST | `/api/auth/login` | – | JSON `{username, password}` → `{token, user}` |
| GET | `/api/me` | ✔ | Data user yang login |
| GET | `/api/items` | opsional | Feed Home. Query: `q`, `sort` (`newest`, `price-asc`, `price-desc`, `name-asc`, `name-desc`), `page`, `limit` (maks 50). **Bila login, item milik sendiri tidak ikut tampil.** |
| GET | `/api/items/:id` | opsional | Detail item |
| GET | `/api/me/items` | ✔ | Halaman My Items: item milik user yang login |
| POST | `/api/items` | ✔ | Tambah item. `multipart/form-data`: `title`, `description`, `price`, `stock`, `photo` (opsional; JPEG/PNG/WebP maks 5 MB) |
| PUT | `/api/items/:id` | ✔ pemilik | Ubah item (field sama; `photo` mengganti, `remove_photo=true` menghapus foto) |
| DELETE | `/api/items/:id` | ✔ pemilik | Hapus item beserta fotonya |

Bentuk item:

```json
{ "id": 1, "title": "...", "description": "...", "photo_url": "/api/uploads/ab12.png",
  "price": 85000, "stock": 3, "is_owner": false,
  "seller": { "id": 2, "name": "Budi" }, "created_at": "..." }
```

`is_owner` adalah "status" item: dihitung backend untuk setiap request (apakah `seller_id` = user yang login), bukan kolom database.

## Status

- [x] Frontend: Home, Search, Cart, Login, Register, About (data produk masih sementara)
- [x] Backend: auth (register, login, JWT) dan CRUD item dengan upload foto
- [ ] Hubungkan frontend ke API (login/register, Home, My Items, tambah/edit/hapus item)
- [ ] Cart & order
