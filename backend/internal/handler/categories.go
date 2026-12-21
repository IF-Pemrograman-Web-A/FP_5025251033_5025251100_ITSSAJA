package handler

import (
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"itssaja/backend/internal/middleware"
	"itssaja/backend/internal/model"
)

const maxCategoryBody = 4 << 10

type categoryResponse struct {
	ID           uint   `json:"id"`
	Value        string `json:"value"` // slug
	Label        string `json:"label"`
	Editable     bool   `json:"editable"` // true bila dibuat oleh user yang sedang melihat
	ProductCount int64  `json:"product_count"`
}

func toCategoryResponse(cat model.Category, uid uint, count int64) categoryResponse {
	return categoryResponse{
		ID: cat.ID, Value: cat.Slug, Label: cat.Name, ProductCount: count,
		Editable: uid != 0 && cat.CreatedBy != nil && *cat.CreatedBy == uid,
	}
}

// ListCategories: publik. "others" selalu paling bawah, sisanya sesuai urutan dibuat.
func (h *Handler) ListCategories(c *gin.Context) {
	var rows []struct {
		model.Category
		ProductCount int64
	}
	err := h.DB.Model(&model.Category{}).
		Select("categories.*, (SELECT COUNT(*) FROM products WHERE products.category_id = categories.id) AS product_count").
		Order("CASE WHEN slug = 'others' THEN 1 ELSE 0 END, id").Scan(&rows).Error
	if err != nil {
		serverError(c, err)
		return
	}
	uid := middleware.UserID(c)
	out := make([]categoryResponse, 0, len(rows))
	for _, r := range rows {
		out = append(out, toCategoryResponse(r.Category, uid, r.ProductCount))
	}
	c.JSON(http.StatusOK, gin.H{"categories": out})
}

func (h *Handler) CreateCategory(c *gin.Context) {
	uid := middleware.UserID(c)
	name, ok := h.categoryName(c, 0)
	if !ok {
		return
	}
	base := model.Slugify(name)
	// Slug bisa bentrok walau nama berbeda (mis. setelah rename): tambahkan akhiran.
	for i := 1; i <= 50; i++ {
		slug := base
		if i > 1 {
			slug = fmt.Sprintf("%s-%d", base, i)
		}
		cat := model.Category{Slug: slug, Name: name, CreatedBy: &uid}
		err := h.DB.Create(&cat).Error
		if err == nil {
			c.JSON(http.StatusCreated, gin.H{"category": toCategoryResponse(cat, uid, 0)})
			return
		}
		if !errors.Is(err, gorm.ErrDuplicatedKey) {
			serverError(c, err)
			return
		}
	}
	fail(c, http.StatusConflict, "could not create this category, try another name")
}

// UpdateCategory mengganti nama; slug tetap agar produk dan tautan filter tidak putus.
func (h *Handler) UpdateCategory(c *gin.Context) {
	uid := middleware.UserID(c)
	cat, ok := h.ownedCategory(c, uid)
	if !ok {
		return
	}
	name, ok := h.categoryName(c, cat.ID)
	if !ok {
		return
	}
	if err := h.DB.Model(&cat).Update("name", name).Error; err != nil {
		serverError(c, err)
		return
	}
	var count int64
	if err := h.DB.Model(&model.Item{}).Where("category_id = ?", cat.ID).Count(&count).Error; err != nil {
		serverError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"category": toCategoryResponse(cat, uid, count)})
}

// DeleteCategory menolak (409) kategori yang masih dipakai produk siapa pun.
// Foreign key RESTRICT menjaga hal yang sama bila ada produk masuk bersamaan.
func (h *Handler) DeleteCategory(c *gin.Context) {
	cat, ok := h.ownedCategory(c, middleware.UserID(c))
	if !ok {
		return
	}
	var count int64
	if err := h.DB.Model(&model.Item{}).Where("category_id = ?", cat.ID).Count(&count).Error; err != nil {
		serverError(c, err)
		return
	}
	if count > 0 {
		fail(c, http.StatusConflict, fmt.Sprintf("category is still used by %d product(s)", count))
		return
	}
	if err := h.DB.Delete(&cat).Error; err != nil {
		if errors.Is(err, gorm.ErrForeignKeyViolated) {
			fail(c, http.StatusConflict, "category is still used by a product")
			return
		}
		serverError(c, err)
		return
	}
	c.Status(http.StatusNoContent)
}

// categoryName membaca dan memvalidasi {name}; nama unik tanpa membedakan huruf besar/kecil.
func (h *Handler) categoryName(c *gin.Context, exceptID uint) (string, bool) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxCategoryBody)
	var req struct {
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return "", false
	}
	name := strings.Join(strings.Fields(req.Name), " ")
	if n := runeLen(name); n < 2 || n > 60 {
		failValidation(c, map[string]string{"name": "must be 2-60 characters"})
		return "", false
	}
	var count int64
	if err := h.DB.Model(&model.Category{}).Where("LOWER(name) = LOWER(?) AND id <> ?", name, exceptID).Count(&count).Error; err != nil {
		serverError(c, err)
		return "", false
	}
	if count > 0 {
		fail(c, http.StatusConflict, "a category with this name already exists")
		return "", false
	}
	return name, true
}

func (h *Handler) ownedCategory(c *gin.Context, uid uint) (model.Category, bool) {
	var cat model.Category
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err == nil {
		err = h.DB.First(&cat, id).Error
	}
	if err != nil {
		var numErr *strconv.NumError
		if errors.As(err, &numErr) || errors.Is(err, gorm.ErrRecordNotFound) {
			fail(c, http.StatusNotFound, "category not found")
		} else {
			serverError(c, err)
		}
		return cat, false
	}
	if cat.CreatedBy == nil || *cat.CreatedBy != uid {
		fail(c, http.StatusForbidden, "you can only modify categories you created")
		return cat, false
	}
	return cat, true
}

// categoryBySlug dipakai filter daftar; slug tak dikenal = 422.
func (h *Handler) categoryBySlug(c *gin.Context, slug string) (model.Category, bool) {
	var cat model.Category
	if err := h.DB.Where("slug = ?", slug).Limit(1).Find(&cat).Error; err != nil {
		serverError(c, err)
		return cat, false
	}
	if cat.ID == 0 {
		failValidation(c, map[string]string{"category": "unknown category"})
		return cat, false
	}
	return cat, true
}
