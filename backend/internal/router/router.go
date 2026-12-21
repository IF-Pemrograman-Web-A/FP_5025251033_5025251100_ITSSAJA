package router

import (
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"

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
	api.GET("/uploads/:name", h.ServePhoto)

	api.POST("/auth/register", h.Register)
	api.POST("/auth/login", h.Login)

	// Publik; hasilnya menyesuaikan diri bila ada token (feed menyembunyikan item milik sendiri).
	api.GET("/categories", optional, h.ListCategories)
	api.GET("/items", optional, h.ListItems)
	api.GET("/items/:id", optional, h.GetItem)

	// Wajib login.
	api.GET("/me", required, h.Me)
	api.GET("/me/items", required, h.MyItems)
	api.POST("/items", required, h.CreateItem)
	api.PUT("/items/:id", required, h.UpdateItem)
	api.DELETE("/items/:id", required, h.DeleteItem)

	// Kategori: semua user boleh menambah; ubah/hapus hanya oleh pembuatnya.
	api.POST("/categories", required, h.CreateCategory)
	api.PUT("/categories/:id", required, h.UpdateCategory)
	api.DELETE("/categories/:id", required, h.DeleteCategory)

	// Keranjang disimpan di database per user. Setiap perubahan mengembalikan keranjang lengkap.
	api.GET("/me/cart", required, h.GetCart)
	api.DELETE("/me/cart", required, h.ClearCart)
	api.POST("/me/cart/items", required, h.AddToCart)
	api.PUT("/me/cart/items/:itemId", required, h.SetCartQuantity)
	api.DELETE("/me/cart/items/:itemId", required, h.RemoveFromCart)

	// Order: checkout mengurangi stok; pembeli melihat /me/orders, penjual melihat /me/sales.
	api.POST("/orders", required, h.Checkout)
	api.GET("/orders/:id", required, h.GetOrder)
	api.PATCH("/orders/:id/status", required, h.UpdateOrderStatus)
	api.GET("/me/orders", required, h.MyOrders)
	api.GET("/me/sales", required, h.MySales)

	// Selain /api: sajikan hasil build React; route React jatuh ke index.html.
	r.NoRoute(func(c *gin.Context) {
		p := c.Request.URL.Path
		if c.Request.Method != http.MethodGet || p == "/api" || strings.HasPrefix(p, "/api/") {
			c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
			return
		}
		file := filepath.Join("public", filepath.FromSlash(path.Clean("/"+p)))
		if info, err := os.Stat(file); err != nil || info.IsDir() {
			file = filepath.Join("public", "index.html")
		}
		switch filepath.Base(file) {
		case "sw.js", "index.html":
			c.Header("Cache-Control", "no-cache") // agar versi baru PWA cepat terpakai
		case "manifest.webmanifest":
			c.Header("Content-Type", "application/manifest+json")
		}
		c.File(file)
	})
	return r
}
