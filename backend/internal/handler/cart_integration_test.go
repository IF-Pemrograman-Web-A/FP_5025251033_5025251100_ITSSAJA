package handler_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"itssaja/backend/internal/config"
	"itssaja/backend/internal/database"
	"itssaja/backend/internal/router"
)

// Tes integrasi: butuh PostgreSQL sungguhan, jadi dilewati bila TEST_DATABASE_URL kosong.
// Pakai database KOSONG/sementara (tes menulis data), mis.:
//
//	TEST_DATABASE_URL='postgres://itssaja:itssaja@localhost:15432/itssaja_test?sslmode=disable' go test ./internal/handler/
type api struct {
	t *testing.T
	r *gin.Engine
}

func newAPI(t *testing.T) *api {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL tidak diset; tes integrasi dilewati")
	}
	gin.SetMode(gin.TestMode)
	db, err := database.Connect(dsn)
	if err != nil {
		t.Fatal(err)
	}
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	cfg := config.Config{JWTSecret: "0123456789abcdef0123456789abcdef", JWTTTL: time.Hour, UploadDir: t.TempDir()}
	return &api{t: t, r: router.New(db, cfg)}
}

func (a *api) do(method, path, token string, body any, form map[string]string) (int, map[string]any) {
	a.t.Helper()
	var buf bytes.Buffer
	ctype := ""
	switch {
	case form != nil:
		mw := multipart.NewWriter(&buf)
		for k, v := range form {
			_ = mw.WriteField(k, v)
		}
		_ = mw.Close()
		ctype = mw.FormDataContentType()
	case body != nil:
		_ = json.NewEncoder(&buf).Encode(body)
		ctype = "application/json"
	}
	req := httptest.NewRequest(method, "/api"+path, &buf)
	if ctype != "" {
		req.Header.Set("Content-Type", ctype)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	a.r.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (a *api) register(name string) string {
	a.t.Helper()
	code, out := a.do("POST", "/auth/register", "", map[string]any{
		"name": name, "username": fmt.Sprintf("%s%d", name, time.Now().UnixNano()%1_000_000_000),
		"phone": "081234567890", "password": "password123",
	}, nil)
	if code != http.StatusCreated {
		a.t.Fatalf("register %s: %d %v", name, code, out)
	}
	return out["token"].(string)
}

func (a *api) newItem(token, title, category string, stock int) int {
	a.t.Helper()
	code, out := a.do("POST", "/items", token, nil, map[string]string{
		"title": title, "description": "", "price": "10000", "stock": fmt.Sprint(stock), "category": category,
	})
	if code != http.StatusCreated {
		a.t.Fatalf("create item: %d %v", code, out)
	}
	return int(out["item"].(map[string]any)["id"].(float64))
}

// upload membuat produk dengan field file "photo".
func (a *api) upload(token string, photo []byte) (int, map[string]any) {
	a.t.Helper()
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	for k, v := range map[string]string{"title": "Foto", "price": "1", "stock": "1", "category": "others"} {
		_ = mw.WriteField(k, v)
	}
	fw, _ := mw.CreateFormFile("photo", "x.png")
	_, _ = fw.Write(photo)
	_ = mw.Close()
	req := httptest.NewRequest("POST", "/api/items", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	a.r.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func cartQty(out map[string]any) []int {
	var q []int
	for _, l := range out["items"].([]any) {
		q = append(q, int(l.(map[string]any)["quantity"].(float64)))
	}
	return q
}

func TestCategoryOnItems(t *testing.T) {
	a := newAPI(t)
	seller := a.register("seller")

	if code, _ := a.do("POST", "/items", seller, nil, map[string]string{"title": "x", "price": "1", "stock": "1"}); code != 422 {
		t.Errorf("tanpa category: want 422, got %d", code)
	}
	if code, _ := a.do("POST", "/items", seller, nil, map[string]string{"title": "x", "price": "1", "stock": "1", "category": "nope"}); code != 422 {
		t.Errorf("category tak dikenal: want 422, got %d", code)
	}
	id := a.newItem(seller, "Arduino", "electronics", 3)
	_, out := a.do("GET", fmt.Sprintf("/items/%d", id), "", nil, nil)
	it := out["item"].(map[string]any)
	if it["category"] != "electronics" || it["category_label"] != "Electronics & Gadgets" {
		t.Errorf("item = %v", it)
	}
	if code, _ := a.do("GET", "/items?category=bogus", "", nil, nil); code != 422 {
		t.Errorf("filter tak dikenal: want 422, got %d", code)
	}
	_, list := a.do("GET", "/items?category=electronics&limit=50", "", nil, nil)
	for _, v := range list["data"].([]any) {
		if v.(map[string]any)["category"] != "electronics" {
			t.Errorf("filter bocor: %v", v)
		}
	}
}

func TestCartLifecycle(t *testing.T) {
	a := newAPI(t)
	seller, buyer := a.register("seller"), a.register("buyer")
	item := a.newItem(seller, "Buku", "books-stationery", 4)
	path := fmt.Sprintf("/me/cart/items/%d", item)

	if code, _ := a.do("GET", "/me/cart", "", nil, nil); code != 401 {
		t.Errorf("tanpa token: want 401, got %d", code)
	}
	if code, _ := a.do("POST", "/me/cart/items", seller, map[string]any{"item_id": item}, nil); code != 409 {
		t.Errorf("item sendiri: want 409, got %d", code)
	}
	if code, _ := a.do("POST", "/me/cart/items", buyer, map[string]any{"item_id": 987654321}, nil); code != 404 {
		t.Errorf("item tak ada: want 404, got %d", code)
	}

	_, out := a.do("POST", "/me/cart/items", buyer, map[string]any{"item_id": item, "quantity": 3}, nil)
	if q := cartQty(out); len(q) != 1 || q[0] != 3 {
		t.Fatalf("add 3: %v", out)
	}
	_, out = a.do("POST", "/me/cart/items", buyer, map[string]any{"item_id": item, "quantity": 3}, nil)
	if q := cartQty(out); q[0] != 4 { // dijumlahkan lalu dipotong ke stok 4
		t.Errorf("clamp ke stok: %v", q)
	}
	if code, _ := a.do("PUT", path, buyer, map[string]any{"quantity": 0}, nil); code != 422 {
		t.Errorf("qty 0: want 422, got %d", code)
	}
	_, out = a.do("PUT", path, buyer, map[string]any{"quantity": 2}, nil)
	if q := cartQty(out); q[0] != 2 {
		t.Errorf("put: %v", q)
	}

	// Keranjang terisolasi per user dan bertahan (dibaca ulang dari database).
	other := a.register("other")
	if _, o := a.do("GET", "/me/cart", other, nil, nil); len(o["items"].([]any)) != 0 {
		t.Error("keranjang user lain bocor")
	}
	if _, o := a.do("GET", "/me/cart", buyer, nil, nil); len(o["items"].([]any)) != 1 {
		t.Error("keranjang tidak bertahan")
	}

	// Checkout mengosongkan baris yang dipesan.
	code, res := a.do("POST", "/orders", buyer, map[string]any{
		"payment_method": "cod", "items": []map[string]any{{"item_id": item, "quantity": 2}},
	}, nil)
	if code != http.StatusCreated {
		t.Fatalf("checkout: %d %v", code, res)
	}
	if _, o := a.do("GET", "/me/cart", buyer, nil, nil); len(o["items"].([]any)) != 0 {
		t.Error("keranjang harus kosong setelah checkout")
	}

	// Hapus idempotent.
	if code, _ := a.do("DELETE", path, buyer, nil, nil); code != 200 {
		t.Errorf("delete baris tak ada: want 200, got %d", code)
	}
}
