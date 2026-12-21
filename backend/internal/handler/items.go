package handler

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"log"
	"mime/multipart"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"itssaja/backend/internal/middleware"
	"itssaja/backend/internal/model"
)

const (
	maxPhotoBytes   = 5 << 20
	maxRequestBytes = maxPhotoBytes + (1 << 20) // foto + field teks
	maxFormMemory   = 8 << 20
	defaultLimit    = 12
	maxLimit        = 50
	maxPrice        = 10_000_000_000
	maxStock        = 1_000_000
)

var photoExtensions = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

var sortOrders = map[string]string{
	"newest":     "created_at DESC, id DESC",
	"price-asc":  "price ASC, id ASC",
	"price-desc": "price DESC, id DESC",
	"name-asc":   "LOWER(title) ASC, id ASC",
	"name-desc":  "LOWER(title) DESC, id DESC",
}

// ---------- response ----------

type sellerInfo struct {
	ID   uint   `json:"id"`
	Name string `json:"name"`
}

type itemResponse struct {
	ID            uint       `json:"id"`
	Title         string     `json:"title"`
	Description   string     `json:"description"`
	PhotoURL      string     `json:"photo_url"`
	Category      string     `json:"category"`       // slug, mis. "electronics"
	CategoryLabel string     `json:"category_label"` // label tampilan, mis. "Electronics & Gadgets"
	Price         int64      `json:"price"`
	Stock         int        `json:"stock"`
	IsOwner       bool       `json:"is_owner"` // "status": true bila item ini milik user yang sedang melihat
	Seller        sellerInfo `json:"seller"`
	CreatedAt     time.Time  `json:"created_at"`
}

func toResponse(it model.Item, viewerID uint) itemResponse {
	return itemResponse{
		ID:            it.ID,
		Title:         it.Title,
		Description:   it.Description,
		PhotoURL:      it.PhotoURL,
		Category:      it.Category.Slug,
		CategoryLabel: it.Category.Name,
		Price:         it.Price,
		Stock:         it.Stock,
		IsOwner:       viewerID != 0 && it.SellerID == viewerID,
		Seller:        sellerInfo{ID: it.Seller.ID, Name: it.Seller.Name},
		CreatedAt:     it.CreatedAt,
	}
}

// ---------- baca (publik) ----------

// ListItems: feed Home. Bila request membawa token valid, item milik user itu
// TIDAK ikut ditampilkan (lihat MyItems untuk item miliknya).
func (h *Handler) ListItems(c *gin.Context) {
	uid := middleware.UserID(c)
	base := h.DB.Model(&model.Item{})
	if uid != 0 {
		base = base.Where("seller_id <> ?", uid)
	}
	h.respondList(c, base, uid)
}

// MyItems: item milik user yang login (halaman My Items).
func (h *Handler) MyItems(c *gin.Context) {
	uid := middleware.UserID(c)
	h.respondList(c, h.DB.Model(&model.Item{}).Where("seller_id = ?", uid), uid)
}

func (h *Handler) GetItem(c *gin.Context) {
	id, ok := parseID(c)
	if !ok {
		return
	}
	var item model.Item
	if err := h.DB.Preload("Seller").Preload("Category").First(&item, id).Error; err != nil {
		h.itemLookupError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"item": toResponse(item, middleware.UserID(c))})
}

func (h *Handler) respondList(c *gin.Context, base *gorm.DB, uid uint) {
	page := queryInt(c, "page", 1, 1, 1_000_000)
	limit := queryInt(c, "limit", defaultLimit, 1, maxLimit)

	sortKey := c.DefaultQuery("sort", "newest")
	order, ok := sortOrders[sortKey]
	if !ok {
		failValidation(c, map[string]string{"sort": "must be one of: newest, price-asc, price-desc, name-asc, name-desc"})
		return
	}

	if slug := strings.TrimSpace(c.Query("category")); slug != "" {
		cat, ok := h.categoryBySlug(c, slug)
		if !ok {
			return
		}
		base = base.Where("category_id = ?", cat.ID)
	}
	if q := strings.TrimSpace(c.Query("q")); q != "" {
		base = base.Where("title ILIKE ?", "%"+escapeLike(q)+"%")
	}
	for key, op := range map[string]string{"min_price": ">=", "max_price": "<="} {
		if v, err := strconv.ParseInt(c.Query(key), 10, 64); err == nil && v >= 0 {
			base = base.Where("price "+op+" ?", v)
		}
	}
	base = base.Session(&gorm.Session{}) // aman dipakai ulang untuk Count dan Find

	var total int64
	if err := base.Count(&total).Error; err != nil {
		serverError(c, err)
		return
	}

	var items []model.Item
	if err := base.Preload("Seller").Preload("Category").Order(order).Limit(limit).Offset((page - 1) * limit).Find(&items).Error; err != nil {
		serverError(c, err)
		return
	}

	data := make([]itemResponse, 0, len(items))
	for _, it := range items {
		data = append(data, toResponse(it, uid))
	}
	c.JSON(http.StatusOK, gin.H{"data": data, "page": page, "limit": limit, "total": total})
}

// ---------- tulis (login wajib, hanya pemilik) ----------

func (h *Handler) CreateItem(c *gin.Context) {
	uid := middleware.UserID(c)
	if !h.readForm(c) {
		return
	}
	// Kiriman ulang dari antrean offline: kembalikan produk yang sudah dibuat.
	clientRef := strings.TrimSpace(c.PostForm("client_ref"))
	if len(clientRef) > 36 {
		failValidation(c, map[string]string{"client_ref": "must be at most 36 characters"})
		return
	}
	if clientRef != "" && h.respondByClientRef(c, uid, clientRef) {
		return
	}

	in, fields := parseItemForm(c)
	cat, fields, ok := h.formCategory(c, fields)
	if !ok {
		return
	}
	fh, ok := formPhoto(c)
	if !ok {
		return
	}
	if len(fields) > 0 {
		failValidation(c, fields)
		return
	}

	photoURL := ""
	if fh != nil {
		var err error
		if photoURL, err = h.savePhoto(fh); err != nil {
			h.photoFailure(c, err)
			return
		}
	}

	item := model.Item{
		SellerID: uid, Title: in.Title, Description: in.Description, CategoryID: cat.ID,
		PhotoURL: photoURL, Price: in.Price, Stock: in.Stock,
	}
	if clientRef != "" {
		item.ClientRef = &clientRef
	}
	if err := h.DB.Omit(clause.Associations).Create(&item).Error; err != nil {
		h.removePhoto(photoURL)
		// Dua kiriman bersamaan dengan client_ref sama: yang kalah mengembalikan pemenangnya.
		if errors.Is(err, gorm.ErrDuplicatedKey) && h.respondByClientRef(c, uid, clientRef) {
			return
		}
		serverError(c, err)
		return
	}
	h.respondItem(c, http.StatusCreated, item.ID, uid)
}

// UpdateItem mengganti semua field teks. Foto: kirim file "photo" untuk mengganti,
// atau remove_photo=true untuk menghapus; bila keduanya kosong foto lama dipertahankan.
func (h *Handler) UpdateItem(c *gin.Context) {
	uid := middleware.UserID(c)
	item, ok := h.ownedItem(c, uid)
	if !ok {
		return
	}
	if !h.readForm(c) {
		return
	}
	in, fields := parseItemForm(c)
	cat, fields, ok := h.formCategory(c, fields)
	if !ok {
		return
	}
	fh, ok := formPhoto(c)
	if !ok {
		return
	}
	if len(fields) > 0 {
		failValidation(c, fields)
		return
	}

	oldPhoto := item.PhotoURL
	newPhoto := oldPhoto
	if fh != nil {
		var err error
		if newPhoto, err = h.savePhoto(fh); err != nil {
			h.photoFailure(c, err)
			return
		}
	} else if c.PostForm("remove_photo") == "true" {
		newPhoto = ""
	}

	err := h.DB.Model(&item).Updates(map[string]any{
		"title":       in.Title,
		"description": in.Description,
		"category_id": cat.ID,
		"photo_url":   newPhoto,
		"price":       in.Price,
		"stock":       in.Stock,
	}).Error
	if err != nil {
		if newPhoto != oldPhoto {
			h.removePhoto(newPhoto)
		}
		serverError(c, err)
		return
	}
	if newPhoto != oldPhoto {
		h.removePhoto(oldPhoto)
	}
	h.respondItem(c, http.StatusOK, item.ID, uid)
}

func (h *Handler) DeleteItem(c *gin.Context) {
	item, ok := h.ownedItem(c, middleware.UserID(c))
	if !ok {
		return
	}
	if err := h.DB.Delete(&item).Error; err != nil {
		serverError(c, err)
		return
	}
	h.removePhoto(item.PhotoURL)
	c.Status(http.StatusNoContent)
}

// ownedItem memuat item dan memastikan milik uid (404 bila tidak ada, 403 bila milik orang lain).
func (h *Handler) ownedItem(c *gin.Context, uid uint) (model.Item, bool) {
	id, ok := parseID(c)
	if !ok {
		return model.Item{}, false
	}
	var item model.Item
	if err := h.DB.First(&item, id).Error; err != nil {
		h.itemLookupError(c, err)
		return model.Item{}, false
	}
	if item.SellerID != uid {
		fail(c, http.StatusForbidden, "you can only modify your own items")
		return model.Item{}, false
	}
	return item, true
}

func (h *Handler) respondItem(c *gin.Context, status int, id, uid uint) {
	var item model.Item
	if err := h.DB.Preload("Seller").Preload("Category").First(&item, id).Error; err != nil {
		serverError(c, err)
		return
	}
	c.JSON(status, gin.H{"item": toResponse(item, uid)})
}

// respondByClientRef menjawab 200 bila produk dengan client_ref itu sudah ada.
func (h *Handler) respondByClientRef(c *gin.Context, uid uint, ref string) bool {
	var item model.Item
	if err := h.DB.Where("seller_id = ? AND client_ref = ?", uid, ref).Limit(1).Find(&item).Error; err != nil {
		serverError(c, err)
		return true
	}
	if item.ID == 0 {
		return false
	}
	h.respondItem(c, http.StatusOK, item.ID, uid)
	return true
}

// formCategory menerjemahkan field "category" (slug) menjadi baris categories.
// ok=false berarti respons galat server sudah dikirim.
func (h *Handler) formCategory(c *gin.Context, fields map[string]string) (model.Category, map[string]string, bool) {
	var cat model.Category
	slug := strings.TrimSpace(c.PostForm("category"))
	if err := h.DB.Where("slug = ?", slug).Limit(1).Find(&cat).Error; err != nil {
		serverError(c, err)
		return cat, fields, false
	}
	if cat.ID == 0 {
		fields["category"] = "must be an existing category"
	}
	return cat, fields, true
}

func (h *Handler) itemLookupError(c *gin.Context, err error) {
	if errors.Is(err, gorm.ErrRecordNotFound) {
		fail(c, http.StatusNotFound, "item not found")
		return
	}
	serverError(c, err)
}

// ---------- form & validasi ----------

type itemInput struct {
	Title       string
	Description string
	Price       int64
	Stock       int
}

func parseItemForm(c *gin.Context) (itemInput, map[string]string) {
	fields := map[string]string{}
	in := itemInput{
		Title:       strings.TrimSpace(c.PostForm("title")),
		Description: strings.TrimSpace(c.PostForm("description")),
	}
	if n := runeLen(in.Title); n < 1 || n > 120 {
		fields["title"] = "must be 1-120 characters"
	}
	if runeLen(in.Description) > 2000 {
		fields["description"] = "must be at most 2000 characters"
	}

	price, err := strconv.ParseInt(strings.TrimSpace(c.PostForm("price")), 10, 64)
	if err != nil || price < 0 || price > maxPrice {
		fields["price"] = "must be a whole number of Rupiah between 0 and 10000000000"
	}
	in.Price = price

	stock, err := strconv.Atoi(strings.TrimSpace(c.PostForm("stock")))
	if err != nil || stock < 0 || stock > maxStock {
		fields["stock"] = "must be a whole number between 0 and 1000000"
	}
	in.Stock = stock

	return in, fields
}

// readForm membatasi ukuran body lalu mem-parse form. Frontend memakai FormData
// (multipart/form-data, wajib bila ada foto); form-urlencoded juga diterima untuk
// request tanpa foto, mis. dari curl.
func (h *Handler) readForm(c *gin.Context) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxRequestBytes)

	var err error
	switch c.ContentType() {
	case "multipart/form-data":
		err = c.Request.ParseMultipartForm(maxFormMemory)
	case "application/x-www-form-urlencoded":
		err = c.Request.ParseForm()
	default:
		fail(c, http.StatusBadRequest, "expected multipart/form-data or application/x-www-form-urlencoded")
		return false
	}
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			fail(c, http.StatusRequestEntityTooLarge, "request too large (photo max 5 MB)")
		} else {
			fail(c, http.StatusBadRequest, "invalid form data")
		}
		return false
	}
	return true
}

func formPhoto(c *gin.Context) (*multipart.FileHeader, bool) {
	if c.ContentType() != "multipart/form-data" {
		return nil, true // tanpa multipart tidak mungkin ada file
	}
	fh, err := c.FormFile("photo")
	if err != nil {
		if errors.Is(err, http.ErrMissingFile) {
			return nil, true
		}
		fail(c, http.StatusBadRequest, "invalid photo upload")
		return nil, false
	}
	return fh, true
}

// ---------- foto ----------

type photoError string

func (e photoError) Error() string { return string(e) }

func (h *Handler) photoFailure(c *gin.Context, err error) {
	var pe photoError
	if errors.As(err, &pe) {
		failValidation(c, map[string]string{"photo": pe.Error()})
		return
	}
	serverError(c, err)
}

// savePhoto memeriksa isi file (bukan hanya ekstensi/Content-Type kiriman klien),
// lalu menyimpannya dengan nama acak. Mengembalikan URL publiknya.
func (h *Handler) savePhoto(fh *multipart.FileHeader) (string, error) {
	if fh.Size > maxPhotoBytes {
		return "", photoError("must be at most 5 MB")
	}
	src, err := fh.Open()
	if err != nil {
		return "", err
	}
	defer src.Close()

	head := make([]byte, 512)
	n, _ := io.ReadFull(src, head)
	ext, ok := photoExtensions[http.DetectContentType(head[:n])]
	if !ok {
		return "", photoError("must be a JPEG, PNG, or WebP image")
	}
	if _, err := src.Seek(0, io.SeekStart); err != nil {
		return "", err
	}

	raw := make([]byte, 16)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	name := hex.EncodeToString(raw) + ext

	data, err := io.ReadAll(src)
	if err != nil {
		return "", err
	}
	if err := h.DB.Create(&model.Photo{Name: name, Data: data}).Error; err != nil {
		return "", err
	}
	return "/api/uploads/" + name, nil
}

func (h *Handler) removePhoto(url string) {
	if url == "" {
		return
	}
	if err := h.DB.Delete(&model.Photo{}, "name = ?", filepath.Base(url)).Error; err != nil {
		log.Printf("remove photo %s: %v", url, err)
	}
}

// ---------- util ----------

func parseID(c *gin.Context) (uint, bool) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil || id == 0 {
		fail(c, http.StatusNotFound, "item not found")
		return 0, false
	}
	return uint(id), true
}

func queryInt(c *gin.Context, key string, def, min, max int) int {
	v, err := strconv.Atoi(c.Query(key))
	if err != nil || v < min || v > max {
		return def
	}
	return v
}
