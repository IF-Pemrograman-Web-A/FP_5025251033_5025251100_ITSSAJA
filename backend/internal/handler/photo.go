package handler

import (
	"net/http"

	"github.com/gin-gonic/gin"

	"itssaja/backend/internal/model"
)

// ServePhoto: GET /api/uploads/:name
func (h *Handler) ServePhoto(c *gin.Context) {
	var p model.Photo
	if err := h.DB.First(&p, "name = ?", c.Param("name")).Error; err != nil {
		fail(c, http.StatusNotFound, "photo not found")
		return
	}
	// Nama acak dan isinya tidak pernah berubah, jadi aman di-cache lama.
	c.Header("Cache-Control", "public, max-age=31536000, immutable")
	c.Data(http.StatusOK, http.DetectContentType(p.Data), p.Data)
}
