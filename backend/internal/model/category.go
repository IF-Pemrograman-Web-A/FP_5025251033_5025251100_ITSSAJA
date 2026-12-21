package model

import (
	"regexp"
	"strings"
	"time"
)

// Category adalah kategori produk (tabel categories).
//
// Kategori bawaan (CreatedBy = nil) tidak bisa diubah/dihapus. Kategori buatan user
// hanya bisa diubah/dihapus oleh pembuatnya, karena dipakai bersama oleh semua toko.
type Category struct {
	ID        uint   `gorm:"primaryKey"`
	Slug      string `gorm:"size:30;not null;uniqueIndex:idx_categories_slug"` // dipakai di API, tidak berubah saat rename
	Name      string `gorm:"size:60;not null"`
	CreatedBy *uint  `gorm:"index:idx_categories_created_by"`
	CreatedAt time.Time
	UpdatedAt time.Time
}

// DefaultCategory adalah slug untuk produk lama yang kategorinya tidak dikenal.
const DefaultCategory = "others"

var nonSlug = regexp.MustCompile(`[^a-z0-9]+`)

// Slugify mengubah nama menjadi slug maksimal 24 karakter (menyisakan ruang untuk akhiran "-2").
// Nama tanpa huruf/angka latin menjadi "category".
func Slugify(name string) string {
	s := strings.Trim(nonSlug.ReplaceAllString(strings.ToLower(name), "-"), "-")
	if len(s) > 24 {
		s = strings.TrimRight(s[:24], "-")
	}
	if s == "" {
		return "category"
	}
	return s
}
