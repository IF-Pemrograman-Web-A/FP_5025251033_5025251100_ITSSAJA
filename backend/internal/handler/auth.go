package handler

import (
	"errors"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"

	"itssaja/backend/internal/auth"
	"itssaja/backend/internal/middleware"
	"itssaja/backend/internal/model"
)

var dummyHash = func() string {
	h, err := bcrypt.GenerateFromPassword([]byte("dummy-password"), bcrypt.DefaultCost)
	if err != nil {
		panic(err)
	}
	return string(h)
}()

const maxPasswordBytes = 72 // batas bcrypt

type registerRequest struct {
	Name     string `json:"name"`
	Username string `json:"username"`
	Password string `json:"password"`
	Phone    string `json:"phone"`
}

type loginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (h *Handler) Register(c *gin.Context) {
	var req registerRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}

	name := strings.TrimSpace(req.Name)
	username := normalizeUsername(req.Username)
	phone, phoneOK := normalizePhone(req.Phone)

	fields := map[string]string{}
	if n := runeLen(name); n < 1 || n > 100 {
		fields["name"] = "must be 1-100 characters"
	}
	if !usernameRe.MatchString(username) {
		fields["username"] = "must be 3-32 characters: letters, digits, '_' or '.'"
	}
	if len(req.Password) < 8 || len(req.Password) > maxPasswordBytes {
		fields["password"] = "must be 8-72 characters"
	}
	if !phoneOK {
		fields["phone"] = "must be a valid Indonesian mobile number (e.g. 081234567890)"
	}
	if len(fields) > 0 {
		failValidation(c, fields)
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		serverError(c, err)
		return
	}

	user := model.User{Name: name, Username: username, PasswordHash: string(hash), Phone: phone}
	if err := h.DB.Create(&user).Error; err != nil {
		if errors.Is(err, gorm.ErrDuplicatedKey) {
			fail(c, http.StatusConflict, "username already taken")
			return
		}
		serverError(c, err)
		return
	}

	h.respondWithToken(c, http.StatusCreated, user)
}

func (h *Handler) Login(c *gin.Context) {
	var req loginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		fail(c, http.StatusBadRequest, "invalid JSON body")
		return
	}

	var user model.User
	err := h.DB.Where("username = ?", normalizeUsername(req.Username)).First(&user).Error
	found := err == nil
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		serverError(c, err)
		return
	}

	hash := dummyHash
	if found {
		hash = user.PasswordHash
	}
	passwordOK := len(req.Password) <= maxPasswordBytes &&
		bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) == nil

	if !found || !passwordOK {
		fail(c, http.StatusUnauthorized, "invalid username or password")
		return
	}

	h.respondWithToken(c, http.StatusOK, user)
}

func (h *Handler) Me(c *gin.Context) {
	var user model.User
	if err := h.DB.First(&user, middleware.UserID(c)).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			fail(c, http.StatusUnauthorized, "account no longer exists")
			return
		}
		serverError(c, err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": user})
}

func (h *Handler) respondWithToken(c *gin.Context, status int, user model.User) {
	token, err := auth.NewToken(h.Cfg.JWTSecret, user.ID, h.Cfg.JWTTTL)
	if err != nil {
		serverError(c, err)
		return
	}
	c.JSON(status, gin.H{"token": token, "user": user})
}
