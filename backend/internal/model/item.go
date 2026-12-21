package model

import "time"

// Item adalah barang yang dijual user.
//
// "Status" (milik sendiri atau bukan) sengaja TIDAK disimpan di database:
// nilainya bergantung pada siapa yang sedang melihat. Backend menghitungnya
// sebagai is_owner dengan membandingkan SellerID dengan user yang login.
type Item struct {
	ID          uint     `gorm:"primaryKey"`
	SellerID    uint     `gorm:"not null;index;uniqueIndex:idx_products_client_ref"`
	Seller      User     `gorm:"foreignKey:SellerID;constraint:OnDelete:CASCADE"`
	CategoryID  uint     `gorm:"not null;index"`
	Category    Category `gorm:"foreignKey:CategoryID;constraint:OnDelete:RESTRICT"`
	Title       string   `gorm:"size:120;not null"`
	Description string   `gorm:"type:text;not null;default:''"`
	PhotoURL    string   `gorm:"size:255;not null;default:''"`
	Price       int64    `gorm:"not null;check:chk_products_price,price >= 0"` // Rupiah, bilangan bulat
	Stock       int      `gorm:"not null;check:chk_products_stock,stock >= 0"`
	// ClientRef diisi frontend saat produk dibuat, agar sinkronisasi offline yang
	// diulang tidak membuat produk ganda. NULL untuk klien lain.
	ClientRef *string `gorm:"size:36;uniqueIndex:idx_products_client_ref"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

// TableName: di database (dan di ERD) entitas ini bernama products.
func (Item) TableName() string { return "products" }
