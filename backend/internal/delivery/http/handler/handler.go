package handler

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/delivery/ws"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mailer"
	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mpesa"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

type Handler struct {
	DB           *pgxpool.Pool
	Redis        *redis.Client
	Hub          *ws.Hub
	Mpesa        *mpesa.Client
	Mailer       *mailer.Client
	AccessSecret string
	UploadDir    string
}

func (h *Handler) UploadImage(c *gin.Context) {
	file, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "file field is required"})
		return
	}
	ext := strings.ToLower(filepath.Ext(file.Filename))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "only jpg, jpeg, png, webp allowed"})
		return
	}
	if err := os.MkdirAll(h.UploadDir, 0o755); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "storage unavailable"})
		return
	}
	filename := uuid.New().String() + ext
	dst := filepath.Join(h.UploadDir, filename)
	if err := c.SaveUploadedFile(file, dst); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save upload"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"url": "/uploads/" + filename})
}
