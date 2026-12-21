package database

import (
	_ "embed"
	"fmt"
	"log"
	"os"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/logger"

	"itssaja/backend/internal/model"
)

func Connect(dsn string) (*gorm.DB, error) {
	cfg := &gorm.Config{
		TranslateError: true,
		Logger:         logger.New(log.New(os.Stderr, "", log.LstdFlags), logger.Config{LogLevel: logger.Warn}),
	}

	var lastErr error
	for attempt := 1; attempt <= 10; attempt++ {
		db, err := gorm.Open(postgres.Open(dsn), cfg)
		if err == nil {
			sqlDB, derr := db.DB()
			if derr == nil && sqlDB.Ping() == nil {
				sqlDB.SetMaxOpenConns(20)
				sqlDB.SetMaxIdleConns(5)
				sqlDB.SetConnMaxLifetime(30 * time.Minute)
				return db, nil
			}
			if derr != nil {
				err = derr
			}
		}
		lastErr = err
		log.Printf("database not ready (attempt %d/10): %v", attempt, err)
		time.Sleep(time.Second)
	}
	return nil, fmt.Errorf("connect database: %w", lastErr)
}

//go:embed upgrade.sql
var upgradeSQL string

// DefaultCategories diisi ulang (tanpa menimpa) setiap start.
var DefaultCategories = []model.Category{
	{Slug: "books-stationery", Name: "Books & Stationery"},
	{Slug: "electronics", Name: "Electronics & Gadgets"},
	{Slug: "lab-tools", Name: "Lab & Engineering Tools"},
	{Slug: "fashion", Name: "Fashion & Accessories"},
	{Slug: "food-drinks", Name: "Food & Beverages"},
	{Slug: "dorm-home", Name: "Dorm & Home Essentials"},
	{Slug: "vehicles", Name: "Vehicles & Accessories"},
	{Slug: "hobbies-sports", Name: "Hobbies & Sports"},
	{Slug: "merch-tickets", Name: "Merchandise & Tickets"},
	{Slug: "services", Name: "Services"},
	{Slug: model.DefaultCategory, Name: "Others"},
}

func Migrate(db *gorm.DB) error {
	if err := db.Exec(upgradeSQL).Error; err != nil {
		return fmt.Errorf("upgrade schema: %w", err)
	}
	if err := db.AutoMigrate(&model.User{}, &model.Category{}, &model.Item{}, &model.Order{}, &model.OrderItem{}, &model.CartItem{}, &model.Photo{}); err != nil {
		return err
	}
	seed := append([]model.Category(nil), DefaultCategories...) // Create mengisi ID pada salinan
	return db.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "slug"}}, DoNothing: true}).Create(&seed).Error
}
