package model

import "time"

// Item adalah barang yang dijual user.
//
// "Status" (milik sendiri atau bukan) sengaja TIDAK disimpan di database:
// nilainya bergantung pada siapa yang sedang melihat. Backend menghitungnya
// sebagai is_owner dengan membandingkan SellerID dengan user yang login.
type Item struct {
	ID          uint   `gorm:"primaryKey"`
	SellerID    uint   `gorm:"not null;index"`
	Seller      User   `gorm:"foreignKey:SellerID;constraint:OnDelete:CASCADE"`
	Title       string `gorm:"size:120;not null"`
	Description string `gorm:"type:text;not null;default:''"`
	PhotoURL    string `gorm:"size:255;not null;default:''"`
	Price       int64  `gorm:"not null;check:chk_items_price,price >= 0"` // Rupiah, bilangan bulat
	Stock       int    `gorm:"not null;check:chk_items_stock,stock >= 0"`
	CreatedAt   time.Time
	UpdatedAt   time.Time
}
