package model

import "time"

// CartItem adalah satu baris keranjang milik satu user. Keranjang disimpan di database
// agar bertahan saat refresh, ganti browser, atau ganti perangkat.
//
// Hanya (user, item, jumlah) yang disimpan. Judul, harga, dan stok selalu dibaca langsung
// dari tabel products, sehingga keranjang tidak pernah menampilkan harga yang basi.
// Baris ikut terhapus bila item atau user dihapus (ON DELETE CASCADE).
type CartItem struct {
	ID        uint `gorm:"primaryKey"`
	UserID    uint `gorm:"not null;uniqueIndex:idx_cart_user_item"`
	User      User `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE"`
	ItemID    uint `gorm:"column:product_id;not null;uniqueIndex:idx_cart_user_item;index"`
	Item      Item `gorm:"foreignKey:ItemID;constraint:OnDelete:CASCADE"`
	Quantity  int  `gorm:"not null;check:chk_cart_items_quantity,quantity > 0"`
	CreatedAt time.Time
	UpdatedAt time.Time
}
