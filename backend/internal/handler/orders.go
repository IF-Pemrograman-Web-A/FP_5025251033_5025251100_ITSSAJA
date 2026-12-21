package handler

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"itssaja/backend/internal/middleware"
	"itssaja/backend/internal/model"
)

const (
	maxCheckoutLines = 50
	maxOrderBody     = 64 << 10
)

// ---------- response ----------

type orderItemResponse struct {
	ItemID   *uint  `json:"item_id"` // null bila item sudah dihapus penjual
	Title    string `json:"title"`
	Price    int64  `json:"price"`
	Quantity int    `json:"quantity"`
	Subtotal int64  `json:"subtotal"`
}

// partyInfo adalah "lawan transaksi". Nomor HP hanya dibuka di dalam sebuah order
// (agar pembeli dan penjual bisa berkoordinasi) dan disembunyikan setelah dibatalkan.
type partyInfo struct {
	ID    uint   `json:"id"`
	Name  string `json:"name"`
	Phone string `json:"phone,omitempty"`
}

type orderResponse struct {
	ID            uint                `json:"id"`
	Status        string              `json:"status"`
	PaymentMethod string              `json:"payment_method"`
	Total         int64               `json:"total"`
	Role          string              `json:"role"` // peran viewer di order ini: "buyer" atau "seller"
	Counterparty  partyInfo           `json:"counterparty"`
	Items         []orderItemResponse `json:"items"`
	CreatedAt     time.Time           `json:"created_at"`
	UpdatedAt     time.Time           `json:"updated_at"`
}

func toOrderResponse(o model.Order, viewerID uint) orderResponse {
	role, other := "buyer", o.Seller
	if o.SellerID == viewerID {
		role, other = "seller", o.Buyer
	}
	party := partyInfo{ID: other.ID, Name: other.Name}
	if o.Status != model.OrderCancelled {
		party.Phone = other.Phone
	}
	items := make([]orderItemResponse, 0, len(o.Items))
	for _, it := range o.Items {
		items = append(items, orderItemResponse{
			ItemID: it.ItemID, Title: it.Title, Price: it.Price,
			Quantity: it.Quantity, Subtotal: it.Price * int64(it.Quantity),
		})
	}
	return orderResponse{
		ID: o.ID, Status: o.Status, PaymentMethod: o.PaymentMethod, Total: o.Total,
		Role: role, Counterparty: party, Items: items, CreatedAt: o.CreatedAt, UpdatedAt: o.UpdatedAt,
	}
}

func withOrderDetails(db *gorm.DB) *gorm.DB {
	return db.Preload("Buyer").Preload("Seller").
		Preload("Items", func(tx *gorm.DB) *gorm.DB { return tx.Order("id ASC") })
}

// ---------- checkout ----------

type checkoutLine struct {
	ItemID   uint `json:"item_id"`
	Quantity int  `json:"quantity"`
}

type checkoutRequest struct {
	PaymentMethod string         `json:"payment_method"`
	Items         []checkoutLine `json:"items"`
}

// orderProblem menjelaskan mengapa satu baris checkout ditolak.
type orderProblem struct {
	ItemID    uint   `json:"item_id"`
	Title     string `json:"title,omitempty"`
	Reason    string `json:"reason"` // not_found | own_item | insufficient_stock
	Available int    `json:"available"`
}

var errCheckoutRejected = errors.New("checkout rejected")

// Checkout membuat order dari keranjang. Semuanya terjadi dalam SATU transaksi:
// baris item dikunci (FOR UPDATE, urut id agar tidak deadlock), stok diperiksa lalu
// dikurangi. Bila ada satu baris yang gagal, tidak ada yang tersimpan dan stok tidak berubah.
// Item dari beberapa penjual dipecah menjadi satu order per penjual.
func (h *Handler) Checkout(c *gin.Context) {
	uid := middleware.UserID(c)

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxOrderBody)
	var req checkoutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}

	fields := map[string]string{}
	if !slices.Contains(model.PaymentMethods, req.PaymentMethod) {
		fields["payment_method"] = "must be one of: bank-transfer, qris, cod"
	}
	lines, msg := mergeLines(req.Items)
	if msg != "" {
		fields["items"] = msg
	}
	if len(fields) > 0 {
		failValidation(c, fields)
		return
	}

	var created []uint
	var problems []orderProblem
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		ids := make([]uint, len(lines))
		for i, l := range lines {
			ids[i] = l.ItemID
		}
		var items []model.Item
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).
			Where("id IN ?", ids).Order("id ASC").Find(&items).Error; err != nil {
			return err
		}
		byID := make(map[uint]model.Item, len(items))
		for _, it := range items {
			byID[it.ID] = it
		}

		for _, l := range lines {
			it, ok := byID[l.ItemID]
			switch {
			case !ok:
				problems = append(problems, orderProblem{ItemID: l.ItemID, Reason: "not_found"})
			case it.SellerID == uid:
				problems = append(problems, orderProblem{ItemID: l.ItemID, Title: it.Title, Reason: "own_item", Available: it.Stock})
			case it.Stock < l.Quantity:
				problems = append(problems, orderProblem{ItemID: l.ItemID, Title: it.Title, Reason: "insufficient_stock", Available: it.Stock})
			}
		}
		if len(problems) > 0 {
			return errCheckoutRejected
		}

		// Kelompokkan per penjual, urutan sesuai kemunculan pertama di keranjang.
		var sellerOrder []uint
		orders := map[uint]*model.Order{}
		for _, l := range lines {
			it := byID[l.ItemID]
			o, ok := orders[it.SellerID]
			if !ok {
				o = &model.Order{BuyerID: uid, SellerID: it.SellerID, PaymentMethod: req.PaymentMethod, Status: model.OrderPending}
				orders[it.SellerID] = o
				sellerOrder = append(sellerOrder, it.SellerID)
			}
			itemID := it.ID
			o.Items = append(o.Items, model.OrderItem{ItemID: &itemID, Title: it.Title, Price: it.Price, Quantity: l.Quantity})
			o.Total += it.Price * int64(l.Quantity)
		}

		for _, sid := range sellerOrder {
			o := orders[sid]
			if err := tx.Omit("Buyer", "Seller").Create(o).Error; err != nil {
				return err
			}
			created = append(created, o.ID)
		}
		return tx.Where("user_id = ? AND product_id IN ?", uid, ids).Delete(&model.CartItem{}).Error
	})
	if errors.Is(err, errCheckoutRejected) {
		c.AbortWithStatusJSON(http.StatusConflict, gin.H{
			"error":    "some items cannot be ordered",
			"problems": problems,
		})
		return
	}
	if err != nil {
		serverError(c, err)
		return
	}

	var orders []model.Order
	if err := withOrderDetails(h.DB).Where("id IN ?", created).Order("id ASC").Find(&orders).Error; err != nil {
		serverError(c, err)
		return
	}
	out := make([]orderResponse, 0, len(orders))
	for _, o := range orders {
		out = append(out, toOrderResponse(o, uid))
	}
	c.JSON(http.StatusCreated, gin.H{"orders": out})
}

// mergeLines memvalidasi baris keranjang dan menggabungkan item yang sama.
func mergeLines(in []checkoutLine) ([]checkoutLine, string) {
	if len(in) == 0 {
		return nil, "must contain at least one item"
	}
	if len(in) > maxCheckoutLines {
		return nil, "must contain at most 50 items"
	}
	var out []checkoutLine
	idx := map[uint]int{}
	for _, l := range in {
		if l.ItemID == 0 {
			return nil, "every line needs a valid item_id"
		}
		if l.Quantity < 1 || l.Quantity > maxStock {
			return nil, "quantity must be a whole number between 1 and 1000000"
		}
		if i, ok := idx[l.ItemID]; ok {
			out[i].Quantity += l.Quantity
			if out[i].Quantity > maxStock {
				return nil, "quantity must be a whole number between 1 and 1000000"
			}
			continue
		}
		idx[l.ItemID] = len(out)
		out = append(out, l)
	}
	return out, ""
}

// ---------- baca ----------

// MyOrders: pembelian user yang login. MySales: pesanan yang masuk ke user sebagai penjual.
func (h *Handler) MyOrders(c *gin.Context) { h.listOrders(c, "buyer_id") }
func (h *Handler) MySales(c *gin.Context)  { h.listOrders(c, "seller_id") }

func (h *Handler) listOrders(c *gin.Context, column string) {
	uid := middleware.UserID(c)
	page := queryInt(c, "page", 1, 1, 1_000_000)
	limit := queryInt(c, "limit", defaultLimit, 1, maxLimit)

	base := h.DB.Model(&model.Order{}).Where(column+" = ?", uid)
	if s := c.Query("status"); s != "" {
		if !slices.Contains([]string{model.OrderPending, model.OrderPaid, model.OrderCompleted, model.OrderCancelled}, s) {
			failValidation(c, map[string]string{"status": "must be one of: pending, paid, completed, cancelled"})
			return
		}
		base = base.Where("status = ?", s)
	}
	base = base.Session(&gorm.Session{})

	var total int64
	if err := base.Count(&total).Error; err != nil {
		serverError(c, err)
		return
	}
	var orders []model.Order
	if err := withOrderDetails(base).Order("created_at DESC, id DESC").
		Limit(limit).Offset((page - 1) * limit).Find(&orders).Error; err != nil {
		serverError(c, err)
		return
	}
	data := make([]orderResponse, 0, len(orders))
	for _, o := range orders {
		data = append(data, toOrderResponse(o, uid))
	}
	c.JSON(http.StatusOK, gin.H{"data": data, "page": page, "limit": limit, "total": total})
}

// GetOrder hanya untuk pembeli atau penjual order itu; yang lain mendapat 404
// (bukan 403) agar keberadaan order orang lain tidak bocor.
func (h *Handler) GetOrder(c *gin.Context) {
	uid := middleware.UserID(c)
	id, ok := parseOrderID(c)
	if !ok {
		return
	}
	var o model.Order
	if err := withOrderDetails(h.DB).First(&o, id).Error; err != nil || (o.BuyerID != uid && o.SellerID != uid) {
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			serverError(c, err)
			return
		}
		fail(c, http.StatusNotFound, "order not found")
		return
	}
	c.JSON(http.StatusOK, gin.H{"order": toOrderResponse(o, uid)})
}

// ---------- ubah status ----------

type statusRequest struct {
	Status string `json:"status"`
}

// UpdateOrderStatus:
//   - completed: hanya penjual, hanya dari pending
//   - cancelled: pembeli atau penjual, hanya dari pending; stok dikembalikan
func (h *Handler) UpdateOrderStatus(c *gin.Context) {
	uid := middleware.UserID(c)
	id, ok := parseOrderID(c)
	if !ok {
		return
	}
	var req statusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}
	if req.Status != model.OrderPaid && req.Status != model.OrderCompleted && req.Status != model.OrderCancelled {
		failValidation(c, map[string]string{"status": "must be one of: paid, completed, cancelled"})
		return
	}

	var status int
	var msg string
	err := h.DB.Transaction(func(tx *gorm.DB) error {
		var o model.Order
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&o, id).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				status, msg = http.StatusNotFound, "order not found"
				return nil
			}
			return err
		}
		if o.BuyerID != uid && o.SellerID != uid {
			status, msg = http.StatusNotFound, "order not found"
			return nil
		}
		if req.Status == model.OrderCompleted && o.SellerID != uid {
			status, msg = http.StatusForbidden, "only the seller can complete an order"
			return nil
		}
		if req.Status == model.OrderPaid && o.BuyerID != uid {
			status, msg = http.StatusForbidden, "only the buyer can pay an order"
			return nil
		}
		// pending -> paid -> completed; batal boleh dari pending atau paid.
		allowed := map[string]bool{
			model.OrderPaid:      o.Status == model.OrderPending,
			model.OrderCompleted: o.Status == model.OrderPaid,
			model.OrderCancelled: o.Status == model.OrderPending || o.Status == model.OrderPaid,
		}
		if !allowed[req.Status] {
			status, msg = http.StatusConflict, "order is "+o.Status
			return nil
		}
		// Stok berkurang saat dibayar, kembali bila order yang sudah dibayar dibatalkan.
		paying := req.Status == model.OrderPaid
		if paying || (req.Status == model.OrderCancelled && o.Status == model.OrderPaid) {
			var lines []model.OrderItem
			if err := tx.Where("order_id = ?", o.ID).Order("product_id ASC").Find(&lines).Error; err != nil {
				return err
			}
			// Cek semua baris dulu (terkunci) agar tidak ada pengurangan sebagian.
			if paying {
				for _, l := range lines {
					var it model.Item
					if l.ItemID == nil || tx.Clauses(clause.Locking{Strength: "UPDATE"}).First(&it, *l.ItemID).Error != nil || it.Stock < l.Quantity {
						status, msg = http.StatusConflict, "not enough stock for "+l.Title
						return nil
					}
				}
			}
			for _, l := range lines {
				if l.ItemID == nil {
					continue
				}
				delta := l.Quantity
				if paying {
					delta = -delta
				}
				if err := tx.Model(&model.Item{}).Where("id = ?", *l.ItemID).
					Update("stock", gorm.Expr("stock + ?", delta)).Error; err != nil {
					return err
				}
			}
		}
		return tx.Model(&o).Update("status", req.Status).Error
	})
	if err != nil {
		serverError(c, err)
		return
	}
	if status != 0 {
		fail(c, status, msg)
		return
	}

	var o model.Order
	if err := withOrderDetails(h.DB).First(&o, id).Error; err != nil {
		serverError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"order": toOrderResponse(o, uid)})
}

func parseOrderID(c *gin.Context) (uint, bool) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		fail(c, http.StatusNotFound, "order not found")
		return 0, false
	}
	return uint(id), true
}
