package database

import (
	"fmt"
	"log"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"itssaja/backend/internal/model"
)

func Connect(dsn string) (*gorm.DB, error) {
	cfg := &gorm.Config{
		TranslateError: true,
		Logger:         logger.Default.LogMode(logger.Warn),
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

func Migrate(db *gorm.DB) error {
	return db.AutoMigrate(&model.User{}, &model.Item{}, &model.Order{}, &model.OrderItem{})
}
