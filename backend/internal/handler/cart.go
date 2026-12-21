package handler

import (
	"errors"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"itssaja/backend/internal/middleware"
	"itssaja/backend/internal/model"
)

const maxCartBody = 4 << 10

// Keranjang disimpan per user di tabel cart_items. Setiap perubahan mengembalikan
// keranjang lengkap, sehingga frontend (dan tab/perangkat lain) selalu sama dengan server.
//
// Aturan yang dijaga server:
//   - jumlah tidak pernah melebihi stok saat ini (dipotong, bukan ditolak)
//   - item milik sendiri dan item yang habis tidak bisa dimasukkan
//   - satu item hanya satu baris (dijumlahkan), maksimal maxCheckoutLines baris berbeda
//
// Keranjang BUKAN reservasi stok: stok baru dikurangi saat checkout (POST /api/orders),
// yang memeriksa ulang semuanya di dalam satu transaksi.

type cartLineResponse struct {
	Item     itemResponse `json:"item"` // harga dan stok TERKINI, bukan salinan saat dimasukkan
	Quantity int          `json:"quantity"`
}

// loadCart membaca keranjang user beserta data item terkini (urut: yang pertama dimasukkan di atas).
func loadCart(db *gorm.DB, uid uint) ([]cartLineResponse, error) {
	var rows []model.CartItem
	if err := db.Preload("Item.Seller").Preload("Item.Category").Where("user_id = ?", uid).
		Order("created_at ASC, id ASC").Find(&rows).Error; err != nil {
		return nil, err
	}
	out := make([]cartLineResponse, 0, len(rows))
	for _, r := range rows {
		out = append(out, cartLineResponse{Item: toResponse(r.Item, uid), Quantity: r.Quantity})
	}
	return out, nil
}

func (h *Handler) respondCart(c *gin.Context, uid uint) {
	lines, err := loadCart(h.DB, uid)
	if err != nil {
		serverError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"items": lines})
}

// GetCart: GET /api/me/cart
func (h *Handler) GetCart(c *gin.Context) {
	h.respondCart(c, middleware.UserID(c))
}

type cartAddRequest struct {
	ItemID   uint `json:"item_id"`
	Quantity *int `json:"quantity"` // kosong = 1
}

// AddToCart: POST /api/me/cart/items. MENAMBAH jumlah (dipotong ke stok).
func (h *Handler) AddToCart(c *gin.Context) {
	uid := middleware.UserID(c)
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxCartBody)
	var req cartAddRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}
	qty := 1
	if req.Quantity != nil {
		qty = *req.Quantity
	}
	fields := map[string]string{}
	if req.ItemID == 0 {
		fields["item_id"] = "is required"
	}
	if qty < 1 || qty > maxStock {
		fields["quantity"] = "must be a whole number between 1 and 1000000"
	}
	if len(fields) > 0 {
		failValidation(c, fields)
		return
	}
	h.saveCartLine(c, uid, req.ItemID, qty, true)
}

type cartSetRequest struct {
	Quantity int `json:"quantity"`
}

// SetCartQuantity: PUT /api/me/cart/items/:itemId. MENGGANTI jumlah (dipotong ke stok).
// Idempotent; bila item belum ada di keranjang, barisnya dibuat.
func (h *Handler) SetCartQuantity(c *gin.Context) {
	uid := middleware.UserID(c)
	itemID, ok := parseItemIDParam(c)
	if !ok {
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxCartBody)
	var req cartSetRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}
	if req.Quantity < 1 || req.Quantity > maxStock {
		failValidation(c, map[string]string{"quantity": "must be a whole number between 1 and 1000000"})
		return
	}
	h.saveCartLine(c, uid, itemID, req.Quantity, false)
}

// saveCartLine: add=true menjumlahkan ke baris yang ada, add=false menimpanya.
// Item dikunci FOR SHARE selama transaksi: penjual tidak bisa mengubah stok atau menghapusnya
// di tengah-tengah, jadi jumlah yang disimpan selalu valid terhadap stok yang kita baca.
func (h *Handler) saveCartLine(c *gin.Context, uid, itemID uint, qty int, add bool) {
	var status int
	var msg string
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var it model.Item
		if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).First(&it, itemID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				status, msg = http.StatusNotFound, "item not found"
				return nil
			}
			return err
		}
		if it.SellerID == uid {
			status, msg = http.StatusConflict, "you cannot add your own item to the cart"
			return nil
		}
		if it.Stock < 1 {
			status, msg = http.StatusConflict, "this item is sold out"
			return nil
		}

		var existing int64
		if err := tx.Model(&model.CartItem{}).Where("user_id = ? AND product_id = ?", uid, itemID).Count(&existing).Error; err != nil {
			return err
		}
		if existing == 0 {
			var lines int64
			if err := tx.Model(&model.CartItem{}).Where("user_id = ?", uid).Count(&lines).Error; err != nil {
				return err
			}
			if lines >= maxCheckoutLines {
				status, msg = http.StatusConflict, "your cart is full (at most 50 different items)"
				return nil
			}
		}

		update := map[string]any{"updated_at": time.Now()}
		if add {
			update["quantity"] = gorm.Expr("LEAST(cart_items.quantity + ?, ?)", qty, it.Stock)
		} else {
			update["quantity"] = min(qty, it.Stock)
		}
		row := model.CartItem{UserID: uid, ItemID: itemID, Quantity: min(qty, it.Stock)}
		return tx.Omit(clause.Associations).Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}, {Name: "product_id"}},
			DoUpdates: clause.Assignments(update),
		}).Create(&row).Error
	})
	if err != nil {
		serverError(c, err)
		return
	}
	if status != 0 {
		fail(c, status, msg)
		return
	}
	h.respondCart(c, uid)
}

// RemoveFromCart: DELETE /api/me/cart/items/:itemId. Idempotent (baris tidak ada = tetap 200).
func (h *Handler) RemoveFromCart(c *gin.Context) {
	uid := middleware.UserID(c)
	itemID, ok := parseItemIDParam(c)
	if !ok {
		return
	}
	if err := h.DB.Where("user_id = ? AND product_id = ?", uid, itemID).Delete(&model.CartItem{}).Error; err != nil {
		serverError(c, err)
		return
	}
	h.respondCart(c, uid)
}

// ClearCart: DELETE /api/me/cart.
func (h *Handler) ClearCart(c *gin.Context) {
	uid := middleware.UserID(c)
	if err := h.DB.Where("user_id = ?", uid).Delete(&model.CartItem{}).Error; err != nil {
		serverError(c, err)
		return
	}
	h.respondCart(c, uid)
}

func parseItemIDParam(c *gin.Context) (uint, bool) {
	id, err := strconv.ParseUint(c.Param("itemId"), 10, 64)
	if err != nil || id == 0 {
		fail(c, http.StatusNotFound, "item not found")
		return 0, false
	}
	return uint(id), true
}
