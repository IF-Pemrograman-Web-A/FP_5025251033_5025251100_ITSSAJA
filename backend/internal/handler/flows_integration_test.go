package handler_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

// Tes integrasi alur kategori, sinkronisasi offline, pembayaran, dan hak akses.

func (a *api) newCategory(token, name string) (int, string) {
	a.t.Helper()
	code, out := a.do("POST", "/categories", token, map[string]any{"name": name}, nil)
	if code != http.StatusCreated {
		a.t.Fatalf("create category: %d %v", code, out)
	}
	cat := out["category"].(map[string]any)
	return int(cat["id"].(float64)), cat["value"].(string)
}

func unique(s string) string { return fmt.Sprintf("%s %d", s, time.Now().UnixNano()) }

func (a *api) stock(item int) int {
	a.t.Helper()
	_, out := a.do("GET", fmt.Sprintf("/items/%d", item), "", nil, nil)
	return int(out["item"].(map[string]any)["stock"].(float64))
}

func (a *api) checkout(token string, item, qty int) int {
	a.t.Helper()
	code, out := a.do("POST", "/orders", token, map[string]any{
		"payment_method": "qris", "items": []map[string]any{{"item_id": item, "quantity": qty}},
	}, nil)
	if code != http.StatusCreated {
		a.t.Fatalf("checkout: %d %v", code, out)
	}
	return int(out["orders"].([]any)[0].(map[string]any)["id"].(float64))
}

func (a *api) setStatus(token string, order int, status string) int {
	a.t.Helper()
	code, _ := a.do("PATCH", fmt.Sprintf("/orders/%d/status", order), token, map[string]any{"status": status}, nil)
	return code
}

func TestCategoryCRUD(t *testing.T) {
	a := newAPI(t)
	owner := a.register("owner")
	name := unique("Alat Gambar")
	id, slug := a.newCategory(owner, name)

	if code, _ := a.do("POST", "/categories", owner, map[string]any{"name": name}, nil); code != 409 {
		t.Errorf("nama ganda: want 409, got %d", code)
	}
	if code, _ := a.do("POST", "/categories", owner, map[string]any{"name": " x "}, nil); code != 422 {
		t.Errorf("nama terlalu pendek: want 422, got %d", code)
	}
	renamed := unique("Alat Lukis")
	code, out := a.do("PUT", fmt.Sprintf("/categories/%d", id), owner, map[string]any{"name": renamed}, nil)
	if code != 200 || out["category"].(map[string]any)["label"] != renamed || out["category"].(map[string]any)["value"] != slug {
		t.Errorf("rename (slug harus tetap): %d %v", code, out)
	}
	if code, _ := a.do("DELETE", fmt.Sprintf("/categories/%d", id), owner, nil, nil); code != 204 {
		t.Errorf("delete: want 204, got %d", code)
	}
	if code, _ := a.do("DELETE", fmt.Sprintf("/categories/%d", id), owner, nil, nil); code != 404 {
		t.Errorf("delete ulang: want 404, got %d", code)
	}
}

func TestCategoryPermissions(t *testing.T) {
	a := newAPI(t)
	owner, other := a.register("owner"), a.register("other")
	id, _ := a.newCategory(owner, unique("Milik Owner"))
	path := fmt.Sprintf("/categories/%d", id)

	if code, _ := a.do("POST", "/categories", "", map[string]any{"name": "Tanpa Login"}, nil); code != 401 {
		t.Errorf("tanpa token: want 401, got %d", code)
	}
	if code, _ := a.do("PUT", path, other, map[string]any{"name": unique("Dibajak")}, nil); code != 403 {
		t.Errorf("ubah milik orang lain: want 403, got %d", code)
	}
	if code, _ := a.do("DELETE", path, other, nil, nil); code != 403 {
		t.Errorf("hapus milik orang lain: want 403, got %d", code)
	}
	_, list := a.do("GET", "/categories", "", nil, nil)
	first := list["categories"].([]any)[0].(map[string]any)
	if code, _ := a.do("DELETE", fmt.Sprintf("/categories/%d", int(first["id"].(float64))), owner, nil, nil); code != 403 {
		t.Errorf("kategori bawaan: want 403, got %d", code)
	}
}

func TestCategoryInUseCannotBeDeleted(t *testing.T) {
	a := newAPI(t)
	owner, seller := a.register("owner"), a.register("seller")
	id, slug := a.newCategory(owner, unique("Dipakai"))
	item := a.newItem(seller, "Kuas", slug, 1) // dipakai toko lain
	path := fmt.Sprintf("/categories/%d", id)

	if code, _ := a.do("DELETE", path, owner, nil, nil); code != 409 {
		t.Errorf("masih dipakai: want 409, got %d", code)
	}
	if code, _ := a.do("DELETE", fmt.Sprintf("/items/%d", item), seller, nil, nil); code != 204 {
		t.Fatalf("delete item: %d", code)
	}
	if code, _ := a.do("DELETE", path, owner, nil, nil); code != 204 {
		t.Errorf("sudah kosong: want 204, got %d", code)
	}
}

func TestOfflineResendDoesNotDuplicate(t *testing.T) {
	a := newAPI(t)
	seller, other := a.register("seller"), a.register("other")
	form := map[string]string{
		"title": "Dibuat offline", "price": "5000", "stock": "2", "category": "others",
		"client_ref": fmt.Sprint(time.Now().UnixNano()),
	}
	c1, first := a.do("POST", "/items", seller, nil, form)
	c2, second := a.do("POST", "/items", seller, nil, form)
	if c1 != 201 || c2 != 200 {
		t.Fatalf("status = %d, %d; want 201, 200", c1, c2)
	}
	id := func(o map[string]any) float64 { return o["item"].(map[string]any)["id"].(float64) }
	if id(first) != id(second) {
		t.Error("kiriman ulang membuat produk baru")
	}
	// client_ref hanya berlaku per penjual.
	if code, out := a.do("POST", "/items", other, nil, form); code != 201 || id(out) == id(first) {
		t.Errorf("penjual lain: %d %v", code, out)
	}
}

func TestPaymentReducesStockAndCancelRestores(t *testing.T) {
	a := newAPI(t)
	seller, buyer := a.register("seller"), a.register("buyer")
	item := a.newItem(seller, "Jas Lab", "lab-tools", 5)
	order := a.checkout(buyer, item, 2)

	if s := a.stock(item); s != 5 {
		t.Errorf("pending belum boleh mengurangi stok, stok=%d", s)
	}
	if code := a.setStatus(buyer, order, "paid"); code != 200 {
		t.Fatalf("pay: %d", code)
	}
	if s := a.stock(item); s != 3 {
		t.Errorf("setelah paid stok=%d, want 3", s)
	}
	if code := a.setStatus(buyer, order, "paid"); code != 409 {
		t.Errorf("bayar dua kali: want 409, got %d", code)
	}
	if code := a.setStatus(seller, order, "cancelled"); code != 200 {
		t.Fatalf("cancel: %d", code)
	}
	if s := a.stock(item); s != 5 {
		t.Errorf("setelah batal stok=%d, want 5", s)
	}
}

func TestOrderRoles(t *testing.T) {
	a := newAPI(t)
	seller, buyer, stranger := a.register("seller"), a.register("buyer"), a.register("stranger")
	item := a.newItem(seller, "Pulpen", "books-stationery", 3)
	order := a.checkout(buyer, item, 1)

	if code := a.setStatus(seller, order, "paid"); code != 403 {
		t.Errorf("penjual membayar: want 403, got %d", code)
	}
	if code := a.setStatus(seller, order, "completed"); code != 409 {
		t.Errorf("selesai sebelum dibayar: want 409, got %d", code)
	}
	if code, _ := a.do("GET", fmt.Sprintf("/orders/%d", order), stranger, nil, nil); code != 404 {
		t.Errorf("order orang lain: want 404, got %d", code)
	}
	a.setStatus(buyer, order, "paid")
	if code := a.setStatus(buyer, order, "completed"); code != 403 {
		t.Errorf("pembeli menyelesaikan: want 403, got %d", code)
	}
	if code := a.setStatus(seller, order, "completed"); code != 200 {
		t.Errorf("penjual menyelesaikan: got %d", code)
	}
}

func TestOneUserIsBuyerAndAdmin(t *testing.T) {
	a := newAPI(t)
	x, y := a.register("userx"), a.register("usery")
	itemX := a.newItem(x, "Barang X", "others", 2)
	itemY := a.newItem(y, "Barang Y", "others", 2)
	a.checkout(x, itemY, 1)
	a.checkout(y, itemX, 1)

	for _, path := range []string{"/me/orders", "/me/sales", "/me/items"} {
		_, out := a.do("GET", path, x, nil, nil)
		if out["total"].(float64) != 1 {
			t.Errorf("%s: total=%v, want 1", path, out["total"])
		}
	}
	if code, _ := a.do("DELETE", fmt.Sprintf("/items/%d", itemY), x, nil, nil); code != 403 {
		t.Errorf("hapus produk toko lain: want 403, got %d", code)
	}
}

func TestPhotoValidation(t *testing.T) {
	a := newAPI(t)
	seller := a.register("seller")
	code, out := a.upload(seller, []byte("bukan gambar"))
	if code != 422 {
		t.Errorf("file teks: want 422, got %d %v", code, out)
	}
	png := append([]byte("\x89PNG\r\n\x1a\n"), make([]byte, 32)...)
	if code, out = a.upload(seller, png); code != 201 || out["item"].(map[string]any)["photo_url"] == "" {
		t.Errorf("png: %d %v", code, out)
	}
}
