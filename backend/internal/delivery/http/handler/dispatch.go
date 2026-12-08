package handler

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
)

func (h *Handler) UpdateRiderLocation(c *gin.Context) {
	var req struct {
		OrderID string  `json:"order_id"`
		Lat     float64 `json:"lat" binding:"required"`
		Lng     float64 `json:"lng" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	riderID := c.GetString("user_id")
	ctx := c.Request.Context()

	_, _ = h.DB.Exec(ctx, `
		INSERT INTO rider_profiles (user_id, is_available, current_location, updated_at)
		VALUES ($1, TRUE, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, NOW())
		ON CONFLICT (user_id) DO UPDATE
		SET current_location = EXCLUDED.current_location, updated_at = NOW()
	`, riderID, req.Lng, req.Lat)

	payload := gin.H{
		"event":     "rider:location_update",
		"rider_id":  riderID,
		"order_id":  req.OrderID,
		"lat":       req.Lat,
		"lng":       req.Lng,
		"timestamp": time.Now(),
	}
	if b, err := json.Marshal(payload); err == nil {
		_ = h.Redis.Set(ctx, "rider:loc:"+riderID, b, 2*time.Minute).Err()
	}

	if req.OrderID != "" {
		_, _ = h.DB.Exec(ctx, `
			UPDATE deliveries SET last_location = ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, updated_at = NOW()
			WHERE order_id = $3 AND rider_id = $4
		`, req.Lng, req.Lat, req.OrderID, riderID)
		h.Hub.Broadcast("order:"+req.OrderID, payload)
	}

	c.JSON(http.StatusOK, gin.H{"status": "location_updated", "lat": req.Lat, "lng": req.Lng})
}
