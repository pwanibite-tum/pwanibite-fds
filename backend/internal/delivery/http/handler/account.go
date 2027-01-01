package handler

import (
	"fmt"
	"net/http"
	"strings"
	"unicode"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/domain"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

func isStrongPassword(pw string) bool {
	if len(pw) < 8 {
		return false
	}
	var hasUpper, hasLower, hasDigit, hasSpecial bool
	for _, r := range pw {
		switch {
		case unicode.IsUpper(r):
			hasUpper = true
		case unicode.IsLower(r):
			hasLower = true
		case unicode.IsDigit(r):
			hasDigit = true
		default:
			hasSpecial = true
		}
	}
	return hasUpper && hasLower && hasDigit && hasSpecial
}

type updateProfileRequest struct {
	FullName *string `json:"full_name"`
	Email    *string `json:"email"`
	Phone    *string `json:"phone"`
}

func (h *Handler) UpdateProfile(c *gin.Context) {
	uid := c.GetString("user_id")
	var req updateProfileRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid profile payload"})
		return
	}

	var u domain.User
	err := h.DB.QueryRow(c.Request.Context(), `
		SELECT id, full_name, email, phone, role, created_at FROM users WHERE id = $1
	`, uid).Scan(&u.ID, &u.FullName, &u.Email, &u.Phone, &u.Role, &u.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	if req.FullName != nil && strings.TrimSpace(*req.FullName) != "" {
		u.FullName = strings.TrimSpace(*req.FullName)
	}
	if req.Email != nil && strings.TrimSpace(*req.Email) != "" {
		u.Email = strings.ToLower(strings.TrimSpace(*req.Email))
	}
	if req.Phone != nil && strings.TrimSpace(*req.Phone) != "" {
		u.Phone = strings.TrimSpace(*req.Phone)
	}

	_, err = h.DB.Exec(c.Request.Context(), `
		UPDATE users SET full_name = $1, email = $2, phone = $3 WHERE id = $4
	`, u.FullName, u.Email, u.Phone, uid)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "that email or phone number is already in use"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"user": u})
}

type changePasswordRequest struct {
	CurrentPassword string `json:"current_password" binding:"required"`
	NewPassword     string `json:"new_password" binding:"required"`
}

func (h *Handler) ChangePassword(c *gin.Context) {
	uid := c.GetString("user_id")
	var req changePasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "current and new passwords are required"})
		return
	}

	if !isStrongPassword(req.NewPassword) {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.",
		})
		return
	}

	var storedHash string
	if err := h.DB.QueryRow(c.Request.Context(), `
		SELECT password_hash FROM users WHERE id = $1 AND is_active = TRUE
	`, uid).Scan(&storedHash); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "account not found"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(storedHash), []byte(req.CurrentPassword)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "current password is incorrect"})
		return
	}

	newHash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), 12)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to secure password"})
		return
	}

	if _, err := h.DB.Exec(c.Request.Context(), `
		UPDATE users SET password_hash = $1 WHERE id = $2
	`, string(newHash), uid); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update password"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "password updated"})
}

// DeleteAccount deactivates the account and anonymizes PII in accordance with Kenya DPA (2019).
func (h *Handler) DeleteAccount(c *gin.Context) {
	uid := c.GetString("user_id")
	tag := uid
	if len(tag) > 8 {
		tag = tag[:8]
	}

	_, err := h.DB.Exec(c.Request.Context(), `
		UPDATE users
		SET is_active = FALSE,
		    full_name = 'Deleted User',
		    email = $1,
		    phone = $2
		WHERE id = $3
	`, fmt.Sprintf("deleted_%s@redacted.pwanibite.local", uid), fmt.Sprintf("DEL-%s", tag), uid)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "could not delete account"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "account deleted and personal data anonymized"})
}
