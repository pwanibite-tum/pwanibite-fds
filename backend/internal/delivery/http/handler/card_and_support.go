package handler

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/domain"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type createCardOrderReq struct {
	RestaurantID    string  `json:"restaurant_id" binding:"required"`
	DeliveryAddress string  `json:"delivery_address" binding:"required"`
	DeliveryLat     float64 `json:"delivery_lat"`
	DeliveryLng     float64 `json:"delivery_lng"`
	CardLast4       string  `json:"card_last4" binding:"required,len=4"`
	CardBrand       string  `json:"card_brand"`
	Items           []struct {
		MenuItemID string `json:"menu_item_id" binding:"required"`
		Quantity   int    `json:"quantity" binding:"required,gt=0"`
	} `json:"items" binding:"required,min=1"`
}

// CreateCardOrder implements the proposal's simulated tokenized card checkout
// (no raw PAN/CVV ever touches the server) and dispatches an email receipt immediately.
func (h *Handler) CreateCardOrder(c *gin.Context) {
	var req createCardOrderReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.DeliveryLat == 0 && req.DeliveryLng == 0 {
		req.DeliveryLat, req.DeliveryLng = -4.0378, 39.6686
	}
	brand := strings.ToUpper(strings.TrimSpace(req.CardBrand))
	if brand == "" {
		brand = "VISA"
	}

	uid := c.GetString("user_id")
	ctx := c.Request.Context()

	tx, err := h.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "transaction start failed"})
		return
	}
	defer tx.Rollback(ctx)

	var deliveryFee float64
	if err := tx.QueryRow(ctx, `SELECT delivery_fee_kes FROM restaurants WHERE id = $1 AND is_open = TRUE`, req.RestaurantID).Scan(&deliveryFee); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "restaurant closed or not found"})
		return
	}

	var subtotal float64
	var resolvedItems []domain.OrderItem
	for _, it := range req.Items {
		var name, cat, img string
		var price float64
		var inStock bool
		err := tx.QueryRow(ctx, `
			SELECT name, category, image_url, price_kes, in_stock
			FROM menu_items WHERE id = $1 AND restaurant_id = $2
		`, it.MenuItemID, req.RestaurantID).Scan(&name, &cat, &img, &price, &inStock)
		if err != nil || !inStock {
			c.JSON(http.StatusBadRequest, gin.H{"error": "menu item unavailable or out of stock"})
			return
		}
		subtotal += price * float64(it.Quantity)
		resolvedItems = append(resolvedItems, domain.OrderItem{
			MenuItemID:   it.MenuItemID,
			ItemName:     name,
			Category:     cat,
			ImageURL:     img,
			Quantity:     it.Quantity,
			UnitPriceKES: price,
		})
	}
	total := subtotal + deliveryFee

	var orderID string
	err = tx.QueryRow(ctx, `
		INSERT INTO orders (customer_id, restaurant_id, status, subtotal_kes, delivery_fee_kes, total_kes, delivery_address, delivery_location)
		VALUES ($1, $2, 'PAID', $3, $4, $5, $6, ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography)
		RETURNING id
	`, uid, req.RestaurantID, subtotal, deliveryFee, total, req.DeliveryAddress, req.DeliveryLng, req.DeliveryLat).Scan(&orderID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create order"})
		return
	}

	for _, it := range resolvedItems {
		_, err = tx.Exec(ctx, `
			INSERT INTO order_items (order_id, menu_item_id, item_name, category, image_url, quantity, unit_price_kes)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
		`, orderID, it.MenuItemID, it.ItemName, it.Category, it.ImageURL, it.Quantity, it.UnitPriceKES)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save order items"})
			return
		}
	}

	tokenRef := "TOK_" + strings.ToUpper(strings.ReplaceAll(uuid.New().String(), "-", "")[:12])
	receipt := brand + "-" + req.CardLast4 + "-" + strings.ToUpper(orderID[:4])
	meta, _ := json.Marshal(map[string]string{"brand": brand, "last4": req.CardLast4, "mode": "tokenized_sandbox"})

	_, err = tx.Exec(ctx, `
		INSERT INTO payments (order_id, provider, checkout_request_id, mpesa_receipt, phone_number, amount_kes, state, raw_callback)
		VALUES ($1, 'CARD_TOKENIZED', $2, $3, $4, $5, 'COMPLETED', $6)
	`, orderID, tokenRef, receipt, brand+" ****"+req.CardLast4, total, meta)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to record tokenized card payment"})
		return
	}

	_, _ = tx.Exec(ctx, `
		INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by, note)
		VALUES ($1, 'AWAITING_PAYMENT', 'PAID', $2, $3)
	`, orderID, uid, "Tokenized card confirmed: "+receipt)

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "commit failed"})
		return
	}

	event := gin.H{
		"event": "order:status_updated", "order_id": orderID,
		"status": domain.StatusPaid, "mpesa_receipt": receipt, "timestamp": time.Now(),
	}
	h.Hub.Broadcast("vendor:"+req.RestaurantID, event)
	go h.sendReceiptAsync(orderID, receipt)

	c.JSON(http.StatusCreated, gin.H{
		"order_id": orderID,
		"status":   domain.StatusPaid,
		"receipt":  receipt,
		"total_kes": total,
	})
}

func (h *Handler) CreateSupportTicket(c *gin.Context) {
	var req struct {
		OrderID  string `json:"order_id" binding:"required"`
		Category string `json:"category" binding:"required"`
		Message  string `json:"message" binding:"required,min=5"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	uid := c.GetString("user_id")
	var id string
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO support_tickets (order_id, user_id, category, message)
		VALUES ($1, $2, $3, $4)
		RETURNING id
	`, req.OrderID, uid, req.Category, req.Message).Scan(&id)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "could not create support ticket for this order"})
		return
	}
	c.JSON(http.StatusCreated, gin.H{"id": id, "status": "OPEN"})
}

func (h *Handler) ListSupportTickets(c *gin.Context) {
	uid := c.GetString("user_id")
	role := c.GetString("user_role")
	ctx := c.Request.Context()

	type ticket struct {
		ID        string    `json:"id"`
		OrderID   string    `json:"order_id"`
		Category  string    `json:"category"`
		Message   string    `json:"message"`
		Status    string    `json:"status"`
		CreatedAt time.Time `json:"created_at"`
	}

	query := `SELECT id, order_id, category, message, status, created_at FROM support_tickets`
	var args []any
	if role != "admin" {
		query += ` WHERE user_id = $1`
		args = append(args, uid)
	}
	query += ` ORDER BY created_at DESC LIMIT 50`

	rows, err := h.DB.Query(ctx, query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load tickets"})
		return
	}
	defer rows.Close()

	list := []ticket{}
	for rows.Next() {
		var t ticket
		if rows.Scan(&t.ID, &t.OrderID, &t.Category, &t.Message, &t.Status, &t.CreatedAt) == nil {
			list = append(list, t)
		}
	}
	c.JSON(http.StatusOK, gin.H{"tickets": list})
}
