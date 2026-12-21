package model

import "time"

// Photo disimpan di database karena filesystem Render gratis tidak permanen.
type Photo struct {
	Name      string `gorm:"primaryKey;size:64"`
	Data      []byte `gorm:"not null"`
	CreatedAt time.Time
}
