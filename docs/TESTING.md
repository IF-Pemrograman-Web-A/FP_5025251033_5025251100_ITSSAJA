# Hasil Pengujian

Dijalankan 21 Desember 2026 di sandbox Linux (1 vCPU, PostgreSQL 16, Chromium), bukan di server production.

| Jenis | Jumlah | Hasil |
|---|---|---|
| Unit + integrasi backend (`go test`) | 18 tes | semua lulus |
| End-to-end di browser (Playwright) | 6 tes | semua lulus |
| Koleksi Postman (Newman) | 39 request, 58 assertion | 0 gagal |
| Lighthouse Accessibility | 12 halaman × mobile & desktop | 100 di semua ([rincian](test-results/lighthouse.md)) |

## Fungsional

| Fitur | Diuji oleh |
|---|---|
| CRUD kategori dan hak akses | `TestCategoryCRUD`, `TestCategoryPermissions`, `TestCategoryInUseCannotBeDeleted`, e2e keyboard |
| Satu user sebagai Admin sekaligus Pembeli | `TestOneUserIsBuyerAndAdmin`, `TestOrderRoles` |
| Bayar mengurangi stok, batal mengembalikan | `TestPaymentReducesStockAndCancelRestores`, Postman |
| Upgrade tabel `items` ke `products` | `TestUpgradeFromItemsTable` |
| Bisa di-install | `test_installable` |
| Produk dibuat offline, tersinkron sekali | `test_product_created_offline_is_synced_once`, `TestOfflineResendDoesNotDuplicate` |
| Keranjang diubah offline | `test_cart_changed_offline_reaches_server` |
| Logout menghapus cache akun | `test_logout_clears_cached_account_data` |
| Keyboard: skip link, menu mobile, dialog | `test_skip_link_and_closed_mobile_menu`, `test_category_crud_with_keyboard_only` |

## Performa (uji beban API)

autocannon, 50 koneksi, 10 detik per endpoint, 203 produk. Load generator berjalan di mesin yang sama dengan server,
dan angka ini tidak mewakili hosting gratis atau jaringan sungguhan.

| Endpoint | Total request | Rata-rata req/s | Latensi p50 (ms) | p99 (ms) | Gagal |
|---|---|---|---|---|---|
| `GET /api/health` | 55251 | 5526 | 7 | 43 | 0 |
| `GET /api/categories` | 32368 | 3237 | 12 | 61 | 0 |
| `GET /api/items` | 23683 | 2369 | 19 | 53 | 0 |
| `GET /api/items?q=barang&sort=price-asc` | 17232 | 1723 | 28 | 57 | 0 |
| `GET /api/items/1` | 41374 | 4138 | 10 | 42 | 0 |

Skor performa halaman dari Lighthouse ada di [test-results/lighthouse.md](test-results/lighthouse.md) (diukur di localhost).

Laporan HTML Lighthouse untuk halaman utama, keranjang, produk, dan kategori ada di `test-results/`.

## Keluaran mentah

```
--- PASS: TestRoundTrip (0.00s)
--- PASS: TestRejects (0.00s)
PASS
ok  	itssaja/backend/internal/auth	0.003s
--- PASS: TestUpgradeFromItemsTable (0.18s)
PASS
ok  	itssaja/backend/internal/database	0.185s
--- PASS: TestMergeLines (0.00s)
--- PASS: TestNormalizePhone (0.00s)
--- PASS: TestUsername (0.00s)
--- PASS: TestEscapeLike (0.00s)
--- PASS: TestCategoryOnItems (0.09s)
--- PASS: TestCartLifecycle (0.28s)
--- PASS: TestCategoryCRUD (0.16s)
--- PASS: TestCategoryPermissions (0.21s)
--- PASS: TestCategoryInUseCannotBeDeleted (0.21s)
--- PASS: TestOfflineResendDoesNotDuplicate (0.21s)
--- PASS: TestPaymentReducesStockAndCancelRestores (0.22s)
--- PASS: TestOrderRoles (0.28s)
--- PASS: TestOneUserIsBuyerAndAdmin (0.22s)
--- PASS: TestPhotoValidation (0.16s)
PASS
ok  	itssaja/backend/internal/handler	2.105s
--- PASS: TestSlugify (0.00s)
PASS
ok  	itssaja/backend/internal/model	0.001s
	itssaja/backend/cmd/server		coverage: 0.0% of statements
ok  	itssaja/backend/internal/auth	0.003s	coverage: 91.7% of statements
	itssaja/backend/internal/config		coverage: 0.0% of statements
ok  	itssaja/backend/internal/database	0.185s	coverage: 65.2% of statements
ok  	itssaja/backend/internal/handler	2.194s	coverage: 64.2% of statements
	itssaja/backend/internal/middleware		coverage: 0.0% of statements
ok  	itssaja/backend/internal/model	0.002s	coverage: 85.7% of statements
	itssaja/backend/internal/router		coverage: 0.0% of statements
total:							(statements)		64.7%
```

```
============================== 6 passed in 8.12s ===============================
```

Keluaran Newman: [test-results/newman.txt](test-results/newman.txt).

## Belum diuji

- Pemeriksaan manual dengan pembaca layar (NVDA/TalkBack); Lighthouse hanya memeriksa sebagian aturan aksesibilitas.
- Instalasi PWA dan mode offline di HP sungguhan, serta di Safari/Firefox.
- Server production (Render/cPanel).
