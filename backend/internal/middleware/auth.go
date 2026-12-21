package middleware

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"itssaja/backend/internal/auth"
)

const userIDKey = "userID"

// UserID mengembalikan ID user yang login, atau 0 bila pengunjung (guest).
func UserID(c *gin.Context) uint {
	if v, ok := c.Get(userIDKey); ok {
		if id, ok := v.(uint); ok {
			return id
		}
	}
	return 0
}

func bearerToken(c *gin.Context) (string, bool) {
	h := c.GetHeader("Authorization")
	if h == "" {
		return "", false
	}
	scheme, token, ok := strings.Cut(h, " ")
	if !ok || !strings.EqualFold(scheme, "Bearer") || token == "" {
		return "", true // header ada tapi bentuknya salah
	}
	return strings.TrimSpace(token), true
}

func unauthorized(c *gin.Context) {
	c.AbortWithStatusJSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
}

// Required menolak request tanpa token yang valid.
func Required(secret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, present := bearerToken(c)
		if !present || token == "" {
			unauthorized(c)
			return
		}
		id, err := auth.ParseToken(secret, token)
		if err != nil {
			unauthorized(c)
			return
		}
		c.Set(userIDKey, id)
		c.Next()
	}
}

// Optional dipakai endpoint publik yang tampilannya bergantung pada user.
// Tanpa header Authorization = guest. Token yang ada tetapi tidak valid/kedaluwarsa
// ditolak 401 agar frontend tahu harus login ulang.
func Optional(secret string) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, present := bearerToken(c)
		if !present {
			c.Next()
			return
		}
		if token == "" {
			unauthorized(c)
			return
		}
		id, err := auth.ParseToken(secret, token)
		if err != nil {
			unauthorized(c)
			return
		}
		c.Set(userIDKey, id)
		c.Next()
	}
}

// SecurityHeaders menambah header dasar; penting karena /api/uploads menyajikan file dari user.
func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Header("X-Content-Type-Options", "nosniff")
		c.Next()
	}
}
