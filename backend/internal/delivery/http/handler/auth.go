package handler

import (
	"net/http"
	"strings"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/domain"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mpesa"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/pkg/jwtutil"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type registerReq struct {
	FullName string `json:"full_name" binding:"required,min=2"`
	Email    string `json:"email" binding:"required,email"`
	Phone    string `json:"phone" binding:"required,min=9"`
	Password string `json:"password" binding:"required,min=6"`
	Role     string `json:"role"`
}

func (h *Handler) Register(c *gin.Context) {
	var req registerReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	role := strings.ToLower(strings.TrimSpace(req.Role))
	if role != "customer" && role != "vendor" && role != "rider" {
		role = "customer"
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "password hashing failed"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	phone := mpesa.NormalizePhone(req.Phone)

	var u domain.User
	err = h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO users (full_name, email, phone, password_hash, role)
		VALUES ($1, $2, $3, $4, $5::user_role)
		RETURNING id, full_name, email, phone, role, created_at
	`, strings.TrimSpace(req.FullName), email, phone, string(hash), role).
		Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.Role, &u.CreatedAt)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "email or phone already registered"})
		return
	}

	if role == "rider" {
		_, _ = h.DB.Exec(c.Request.Context(), `
			INSERT INTO rider_profiles (user_id, is_available, current_location)
			VALUES ($1, TRUE, ST_SetSRID(ST_MakePoint(39.6695, -4.0369), 4326)::geography)
			ON CONFLICT (user_id) DO NOTHING
		`, u.ID)
	}

	token, err := jwtutil.GenerateAccessToken(u.ID, u.Email, u.Role, h.AccessSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "token generation failed"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"user": u, "access_token": token})
}

type loginReq struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required"`
}

func (h *Handler) Login(c *gin.Context) {
	var req loginReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var u domain.User
	err := h.DB.QueryRow(c.Request.Context(), `
		SELECT id, full_name, email, phone, password_hash, role, created_at
		FROM users WHERE email = $1 AND is_active = TRUE
	`, strings.ToLower(strings.TrimSpace(req.Email))).
		Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.PasswordHash, &u.Role, &u.CreatedAt)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}

	token, err := jwtutil.GenerateAccessToken(u.ID, u.Email, u.Role, h.AccessSecret)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "token generation failed"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": u, "access_token": token})
}

func (h *Handler) Me(c *gin.Context) {
	uid := c.GetString("user_id")
	var u domain.User
	err := h.DB.QueryRow(c.Request.Context(), `
		SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = $1
	`, uid).Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.Role, &u.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"user": u})
}
