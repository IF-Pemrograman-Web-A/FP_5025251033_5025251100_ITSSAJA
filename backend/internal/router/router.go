package router

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"itssaja/backend/internal/config"
	"itssaja/backend/internal/handler"
	"itssaja/backend/internal/middleware"
)

func New(db *gorm.DB, cfg config.Config) *gin.Engine {
	r := gin.New()
	r.Use(gin.Logger(), gin.Recovery(), middleware.SecurityHeaders())
	_ = r.SetTrustedProxies(nil)

	h := handler.New(db, cfg)
	optional := middleware.Optional(cfg.JWTSecret)
	required := middleware.Required(cfg.JWTSecret)

	api := r.Group("/api")
	api.GET("/health", h.Health)
	api.Static("/uploads", cfg.UploadDir) // foto item: /api/uploads/<nama-file>

	api.POST("/auth/register", h.Register)
	api.POST("/auth/login", h.Login)

	// Publik; hasilnya menyesuaikan diri bila ada token (feed menyembunyikan item milik sendiri).
	api.GET("/items", optional, h.ListItems)
	api.GET("/items/:id", optional, h.GetItem)

	// Wajib login.
	api.GET("/me", required, h.Me)
	api.GET("/me/items", required, h.MyItems)
	api.POST("/items", required, h.CreateItem)
	api.PUT("/items/:id", required, h.UpdateItem)
	api.DELETE("/items/:id", required, h.DeleteItem)

	// Order: checkout mengurangi stok; pembeli melihat /me/orders, penjual melihat /me/sales.
	api.POST("/orders", required, h.Checkout)
	api.GET("/orders/:id", required, h.GetOrder)
	api.PATCH("/orders/:id/status", required, h.UpdateOrderStatus)
	api.GET("/me/orders", required, h.MyOrders)
	api.GET("/me/sales", required, h.MySales)

	r.NoRoute(func(c *gin.Context) {
		c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
	})
	return r
}
