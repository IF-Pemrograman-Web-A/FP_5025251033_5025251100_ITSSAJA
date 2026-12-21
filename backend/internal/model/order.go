package model

import "time"

// Status order.
const (
	OrderPaid      = "paid" // sudah dibayar (simulasi); stok sudah dikurangi
	OrderPending   = "pending"   // baru dibuat, menunggu diselesaikan penjual
	OrderCompleted = "completed" // diselesaikan penjual
	OrderCancelled = "cancelled" // dibatalkan pembeli/penjual; stok dikembalikan
)

// Metode pembayaran yang diterima. Hanya dicatat; belum ada integrasi pembayaran sungguhan.
var PaymentMethods = []string{"bank-transfer", "qris", "cod"}

// Order adalah satu pesanan dari satu pembeli kepada satu penjual.
// Checkout dengan item dari beberapa penjual dipecah menjadi beberapa Order,
// sehingga status (pending/completed/cancelled) bisa dikelola per penjual.
type Order struct {
	ID            uint        `gorm:"primaryKey"`
	BuyerID       uint        `gorm:"not null;index"`
	Buyer         User        `gorm:"foreignKey:BuyerID"`
	SellerID      uint        `gorm:"not null;index"`
	Seller        User        `gorm:"foreignKey:SellerID"`
	PaymentMethod string      `gorm:"size:20;not null"`
	Status        string      `gorm:"size:20;not null;default:'pending';index"`
	Total         int64       `gorm:"not null"`
	Items         []OrderItem `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE"`
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

// OrderItem menyimpan salinan judul dan harga saat order dibuat (snapshot), sehingga
// riwayat tetap benar walau item kemudian diubah harganya atau dihapus penjual.
// ItemID menjadi NULL bila item dihapus.
type OrderItem struct {
	ID       uint   `gorm:"primaryKey"`
	OrderID  uint   `gorm:"not null;index"`
	ItemID   *uint  `gorm:"column:product_id;index"`
	Item     *Item  `gorm:"foreignKey:ItemID;constraint:OnDelete:SET NULL"`
	Title    string `gorm:"size:120;not null"`
	Price    int64  `gorm:"not null"`
	Quantity int    `gorm:"not null;check:chk_order_items_quantity,quantity > 0"`
}
