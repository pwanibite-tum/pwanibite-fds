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

type createOrderReq struct {
	RestaurantID    string  `json:"restaurant_id" binding:"required"`
	DeliveryAddress string  `json:"delivery_address" binding:"required"`
	DeliveryLat     float64 `json:"delivery_lat"`
	DeliveryLng     float64 `json:"delivery_lng"`
	Phone           string  `json:"phone" binding:"required"`
	Items           []struct {
		MenuItemID string `json:"menu_item_id" binding:"required"`
		Quantity   int    `json:"quantity" binding:"required,gt=0"`
	} `json:"items" binding:"required,min=1"`
}

func (h *Handler) CreateOrder(c *gin.Context) {
	var req createOrderReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.DeliveryLat == 0 && req.DeliveryLng == 0 {
		req.DeliveryLat, req.DeliveryLng = -4.0378, 39.6686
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

	// Save as AWAITING_PAYMENT — NOT a placed order until M-Pesa confirms!
	var orderID string
	err = tx.QueryRow(ctx, `
		INSERT INTO orders (customer_id, restaurant_id, status, subtotal_kes, delivery_fee_kes, total_kes, delivery_address, delivery_location)
		VALUES ($1, $2, 'AWAITING_PAYMENT', $3, $4, $5, $6, ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography)
		RETURNING id
	`, uid, req.RestaurantID, subtotal, deliveryFee, total, req.DeliveryAddress, req.DeliveryLng, req.DeliveryLat).Scan(&orderID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to initialize checkout"})
		return
	}

	for _, it := range resolvedItems {
		_, err = tx.Exec(ctx, `
			INSERT INTO order_items (order_id, menu_item_id, item_name, category, image_url, quantity, unit_price_kes)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
		`, orderID, it.MenuItemID, it.ItemName, it.Category, it.ImageURL, it.Quantity, it.UnitPriceKES)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to save checkout items"})
			return
		}
	}

	// Trigger Safaricom STK Push BEFORE committing; if STK fails, transaction rolls back cleanly
	stk, err := h.Mpesa.InitiateSTKPush(ctx, req.Phone, total, "PB-"+strings.ToUpper(orderID[:6]))
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": err.Error()})
		return
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO payments (order_id, checkout_request_id, phone_number, amount_kes, state)
		VALUES ($1, $2, $3, $4, 'PENDING')
	`, orderID, stk.CheckoutRequestID, stk.NormalizedPhone, total)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to record payment intent"})
		return
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "commit failed"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"order_id":            orderID,
		"status":              domain.StatusAwaitingPayment,
		"subtotal_kes":        subtotal,
		"delivery_fee_kes":    deliveryFee,
		"total_kes":           total,
		"phone":               stk.NormalizedPhone,
		"checkout_request_id": stk.CheckoutRequestID,
		"mpesa_message":       stk.CustomerMessage,
		"simulated":           stk.Simulated,
	})
}

func (h *Handler) finalizeMpesaPayment(c *gin.Context, checkoutReqID string, resultCode int, receipt string, rawPayload []byte) (string, string, string, int) {
	ctx := c.Request.Context()
	tx, err := h.DB.Begin(ctx)
	if err != nil {
		return "error", "", "transaction error", http.StatusInternalServerError
	}
	defer tx.Rollback(ctx)

	var payID, orderID, payState string
	var existingReceipt *string
	err = tx.QueryRow(ctx, `
		SELECT id, order_id, state, mpesa_receipt FROM payments
		WHERE checkout_request_id = $1 FOR UPDATE
	`, checkoutReqID).Scan(&payID, &orderID, &payState, &existingReceipt)
	if err != nil {
		return "not_found", "", "unknown checkout request", http.StatusNotFound
	}

	if payState == "COMPLETED" {
		rec := ""
		if existingReceipt != nil {
			rec = *existingReceipt
		}
		return "PAID", orderID, rec, http.StatusOK
	}

	var restID string
	_ = tx.QueryRow(ctx, `SELECT restaurant_id FROM orders WHERE id = $1`, orderID).Scan(&restID)

	if resultCode == 0 {
		if receipt == "" {
			receipt = "MP" + strings.ToUpper(strings.ReplaceAll(uuid.New().String(), "-", "")[:8])
		}
		_, err = tx.Exec(ctx, `
			UPDATE payments SET state = 'COMPLETED', mpesa_receipt = $1, raw_callback = $2, updated_at = NOW()
			WHERE id = $3
		`, receipt, rawPayload, payID)
		if err != nil {
			return "error", orderID, "payment update failed", http.StatusInternalServerError
		}
		_, _ = tx.Exec(ctx, `UPDATE orders SET status = 'PAID', updated_at = NOW() WHERE id = $1`, orderID)
		_, _ = tx.Exec(ctx, `
			INSERT INTO order_status_history (order_id, previous_status, new_status, note)
			VALUES ($1, 'AWAITING_PAYMENT', 'PAID', $2)
		`, orderID, "M-Pesa confirmed: "+receipt)
		_ = tx.Commit(ctx)

		event := gin.H{
			"event": "order:status_updated", "order_id": orderID,
			"status": domain.StatusPaid, "mpesa_receipt": receipt, "timestamp": time.Now(),
		}
		h.Hub.Broadcast("order:"+orderID, event)
		h.Hub.Broadcast("vendor:"+restID, event)
		go h.sendReceiptAsync(orderID, receipt)

		return "PAID", orderID, receipt, http.StatusOK
	}

	_, _ = tx.Exec(ctx, `UPDATE payments SET state = 'FAILED', raw_callback = $1, updated_at = NOW() WHERE id = $2`, rawPayload, payID)
	_, _ = tx.Exec(ctx, `UPDATE orders SET status = 'CANCELLED', updated_at = NOW() WHERE id = $1`, orderID)
	_ = tx.Commit(ctx)

	h.Hub.Broadcast("order:"+orderID, gin.H{"event": "order:status_updated", "order_id": orderID, "status": domain.StatusCancelled})
	return "FAILED", orderID, "", http.StatusOK
}

func (h *Handler) MpesaCallback(c *gin.Context) {
	raw, _ := c.GetRawData()
	var payload struct {
		Body struct {
			StkCallback struct {
				CheckoutRequestID string `json:"CheckoutRequestID"`
				ResultCode        int    `json:"ResultCode"`
				CallbackMetadata  struct {
					Item []struct {
						Name  string `json:"Name"`
						Value any    `json:"Value"`
					} `json:"Item"`
				} `json:"CallbackMetadata"`
			} `json:"stkCallback"`
		} `json:"Body"`
	}
	if err := json.Unmarshal(raw, &payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid daraja payload"})
		return
	}
	receipt := ""
	for _, it := range payload.Body.StkCallback.CallbackMetadata.Item {
		if it.Name == "MpesaReceiptNumber" {
			if s, ok := it.Value.(string); ok {
				receipt = s
			}
		}
	}
	status, orderID, rec, code := h.finalizeMpesaPayment(c, payload.Body.StkCallback.CheckoutRequestID, payload.Body.StkCallback.ResultCode, receipt, raw)
	c.JSON(code, gin.H{"status": status, "order_id": orderID, "mpesa_receipt": rec})
}

// Live STK Push Status Check (queries DB first, then actively queries Safaricom Daraja)
func (h *Handler) QueryMpesaStatus(c *gin.Context) {
	checkoutReqID := c.Param("checkoutRequestId")
	ctx := c.Request.Context()

	var orderID, payState string
	var receipt *string
	err := h.DB.QueryRow(ctx, `
		SELECT order_id, state, mpesa_receipt FROM payments WHERE checkout_request_id = $1
	`, checkoutReqID).Scan(&orderID, &payState, &receipt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "payment session not found"})
		return
	}

	if payState == "COMPLETED" {
		rec := ""
		if receipt != nil {
			rec = *receipt
		}
		c.JSON(http.StatusOK, gin.H{
			"state":         "PAID",
			"order_id":      orderID,
			"mpesa_receipt": rec,
			"message":       "Payment confirmed via M-Pesa.",
		})
		return
	}
	if payState == "FAILED" {
		c.JSON(http.StatusOK, gin.H{
			"state":   "FAILED",
			"message": "M-Pesa payment was cancelled or failed. Your cart was not charged.",
		})
		return
	}

	qResp, err := h.Mpesa.QuerySTKStatus(ctx, checkoutReqID)
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"state":   "PENDING",
			"message": err.Error(),
		})
		return
	}

	if qResp.ResultCode == "0" {
		raw, _ := json.Marshal(qResp)
		_, oid, rec, _ := h.finalizeMpesaPayment(c, checkoutReqID, 0, "", raw)
		c.JSON(http.StatusOK, gin.H{
			"state":         "PAID",
			"order_id":      oid,
			"mpesa_receipt": rec,
			"message":       "Payment confirmed! Digital receipt sent to your email.",
		})
		return
	}

	if qResp.ResultCode == "PENDING" || qResp.ResultCode == "PROCESSING" || qResp.ResultCode == "" {
		c.JSON(http.StatusOK, gin.H{
			"state":   "PENDING",
			"message": qResp.ResultDesc,
		})
		return
	}

	// Definite failure from Safaricom (e.g. 1032 cancelled, 1037 DS timeout)
	raw, _ := json.Marshal(qResp)
	h.finalizeMpesaPayment(c, checkoutReqID, 1032, "", raw)
	c.JSON(http.StatusOK, gin.H{
		"state":       "FAILED",
		"result_code": qResp.ResultCode,
		"message":     qResp.ResultDesc,
	})
}

func (h *Handler) SimulateMpesaCallback(c *gin.Context) {
	if !h.Mpesa.SimulationMode {
		c.JSON(http.StatusForbidden, gin.H{"error": "simulation disabled while live Daraja is active"})
		return
	}
	var req struct {
		CheckoutRequestID string `json:"checkout_request_id" binding:"required"`
		Success           bool   `json:"success"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	code := 1032
	receipt := ""
	if req.Success {
		code = 0
		receipt = "SIM" + strings.ToUpper(strings.ReplaceAll(uuid.New().String(), "-", "")[:7])
	}
	raw, _ := json.Marshal(req)
	status, orderID, rec, httpCode := h.finalizeMpesaPayment(c, req.CheckoutRequestID, code, receipt, raw)
	c.JSON(httpCode, gin.H{"status": status, "order_id": orderID, "mpesa_receipt": rec})
}

func (h *Handler) UpdateOrderStatus(c *gin.Context) {
	orderID := c.Param("id")
	uid := c.GetString("user_id")

	var req struct {
		Status domain.OrderStatus `json:"status" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	ctx := c.Request.Context()
	tx, err := h.DB.Begin(ctx)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "tx error"})
		return
	}
	defer tx.Rollback(ctx)

	var prevStatus domain.OrderStatus
	var restID string
	err = tx.QueryRow(ctx, `SELECT status, restaurant_id FROM orders WHERE id = $1 FOR UPDATE`, orderID).Scan(&prevStatus, &restID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "order not found"})
		return
	}

	if !domain.CanTransition(prevStatus, req.Status) {
		c.JSON(http.StatusConflict, gin.H{
			"error":   domain.ErrInvalidStatusTransition.Error(),
			"current": prevStatus,
			"target":  req.Status,
		})
		return
	}

	_, err = tx.Exec(ctx, `UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, req.Status, orderID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "status update failed"})
		return
	}
	_, _ = tx.Exec(ctx, `
		INSERT INTO order_status_history (order_id, previous_status, new_status, changed_by)
		VALUES ($1, $2, $3, $4)
	`, orderID, prevStatus, req.Status, uid)

	var assignedRiderID *string
	if req.Status == domain.StatusReady {
		var riderID string
		err := tx.QueryRow(ctx, `
			SELECT rp.user_id
			FROM rider_profiles rp
			JOIN restaurants r ON r.id = $1
			WHERE rp.is_available = TRUE AND rp.current_location IS NOT NULL
			  AND ST_DWithin(rp.current_location, r.location, 10000)
			ORDER BY ST_Distance(rp.current_location, r.location) ASC
			LIMIT 1
		`, restID).Scan(&riderID)
		if err == nil {
			assignedRiderID = &riderID
			_, _ = tx.Exec(ctx, `
				INSERT INTO deliveries (order_id, rider_id)
				VALUES ($1, $2)
				ON CONFLICT (order_id) DO UPDATE SET rider_id = EXCLUDED.rider_id, updated_at = NOW()
			`, orderID, riderID)
		}
	}
	if req.Status == domain.StatusInTransit {
		_, _ = tx.Exec(ctx, `UPDATE deliveries SET pickup_time = NOW(), updated_at = NOW() WHERE order_id = $1`, orderID)
	}
	if req.Status == domain.StatusDelivered {
		_, _ = tx.Exec(ctx, `UPDATE deliveries SET dropoff_time = NOW(), updated_at = NOW() WHERE order_id = $1`, orderID)
	}

	if err := tx.Commit(ctx); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "commit failed"})
		return
	}

	event := gin.H{
		"event": "order:status_updated", "order_id": orderID, "status": req.Status,
		"assigned_rider_id": assignedRiderID, "timestamp": time.Now(),
	}
	h.Hub.Broadcast("order:"+orderID, event)
	h.Hub.Broadcast("vendor:"+restID, event)
	if req.Status == domain.StatusInTransit || req.Status == domain.StatusDelivered {
		go h.sendStatusWhatsAppAsync(orderID, string(req.Status))
	}

	c.JSON(http.StatusOK, event)
}

func (h *Handler) ListOrders(c *gin.Context) {
	uid := c.GetString("user_id")
	role := c.GetString("user_role")
	ctx := c.Request.Context()

	// Strictly hide unpaid AWAITING_PAYMENT & CANCELLED checkout attempts from confirmed orders
	query := `
		SELECT o.id, o.customer_id, u.full_name, u.phone, o.restaurant_id, r.name,
		       o.status, o.subtotal_kes, o.delivery_fee_kes, o.total_kes,
		       o.delivery_address, ST_Y(o.delivery_location::geometry), ST_X(o.delivery_location::geometry),
		       d.rider_id, ru.full_name, p.mpesa_receipt, p.checkout_request_id, o.created_at, o.updated_at
		FROM orders o
		JOIN users u ON u.id = o.customer_id
		JOIN restaurants r ON r.id = o.restaurant_id
		LEFT JOIN deliveries d ON d.order_id = o.id
		LEFT JOIN users ru ON ru.id = d.rider_id
		LEFT JOIN payments p ON p.order_id = o.id
		WHERE o.status NOT IN ('AWAITING_PAYMENT', 'CANCELLED')
	`
	var args []any
	switch role {
	case "customer":
		query += ` AND o.customer_id = $1 ORDER BY o.created_at DESC`
		args = append(args, uid)
	case "vendor":
		query += ` AND r.owner_id = $1 ORDER BY o.created_at DESC`
		args = append(args, uid)
	case "rider":
		query += ` AND (d.rider_id = $1 OR o.status = 'READY') ORDER BY o.created_at DESC`
		args = append(args, uid)
	default:
		query += ` ORDER BY o.created_at DESC LIMIT 100`
	}

	rows, err := h.DB.Query(ctx, query, args...)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load orders"})
		return
	}
	defer rows.Close()

	orders := []domain.Order{}
	for rows.Next() {
		var o domain.Order
		if err := rows.Scan(&o.ID, &o.CustomerID, &o.CustomerName, &o.CustomerPhone,
			&o.RestaurantID, &o.RestaurantName, &o.Status, &o.SubtotalKES, &o.DeliveryFeeKES,
			&o.TotalKES, &o.DeliveryAddress, &o.DeliveryLat, &o.DeliveryLng,
			&o.RiderID, &o.RiderName, &o.MpesaReceipt, &o.CheckoutReqID, &o.CreatedAt, &o.UpdatedAt); err == nil {
			if role == "rider" {
				o.MaskPIIForRider()
			}
			itemRows, ierr := h.DB.Query(ctx, `
				SELECT id, menu_item_id, item_name, category, image_url, quantity, unit_price_kes
				FROM order_items WHERE order_id = $1
			`, o.ID)
			if ierr == nil {
				for itemRows.Next() {
					var it domain.OrderItem
					if itemRows.Scan(&it.ID, &it.MenuItemID, &it.ItemName, &it.Category, &it.ImageURL, &it.Quantity, &it.UnitPriceKES) == nil {
						o.Items = append(o.Items, it)
					}
				}
				itemRows.Close()
			}
			orders = append(orders, o)
		}
	}
	c.JSON(http.StatusOK, gin.H{"orders": orders})
}

func (h *Handler) VendorAnalytics(c *gin.Context) {
	uid := c.GetString("user_id")
	role := c.GetString("user_role")
	ctx := c.Request.Context()

	var totalOrders int
	var totalRevenue float64
	if role == "admin" {
		_ = h.DB.QueryRow(ctx, `SELECT COUNT(*), COALESCE(SUM(total_kes),0) FROM orders WHERE status NOT IN ('AWAITING_PAYMENT','CANCELLED')`).Scan(&totalOrders, &totalRevenue)
	} else {
		_ = h.DB.QueryRow(ctx, `
			SELECT COUNT(o.id), COALESCE(SUM(o.total_kes),0)
			FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
			WHERE r.owner_id = $1 AND o.status NOT IN ('AWAITING_PAYMENT','CANCELLED')
		`, uid).Scan(&totalOrders, &totalRevenue)
	}

	type topItem struct {
		Name    string  `json:"name"`
		Sold    int     `json:"sold"`
		Revenue float64 `json:"revenue_kes"`
	}
	topItems := []topItem{}
	rows, err := h.DB.Query(ctx, `
		SELECT oi.item_name, SUM(oi.quantity) AS sold, SUM(oi.quantity * oi.unit_price_kes) AS rev
		FROM order_items oi
		JOIN orders o ON o.id = oi.order_id
		JOIN restaurants r ON r.id = o.restaurant_id
		WHERE ($1 = 'admin' OR r.owner_id = $2::uuid) AND o.status NOT IN ('AWAITING_PAYMENT','CANCELLED')
		GROUP BY oi.item_name
		ORDER BY sold DESC LIMIT 5
	`, role, uid)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var t topItem
			if rows.Scan(&t.Name, &t.Sold, &t.Revenue) == nil {
				topItems = append(topItems, t)
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"total_orders":      totalOrders,
		"total_revenue_kes": totalRevenue,
		"top_items":         topItems,
	})
}

func (h *Handler) CreateReview(c *gin.Context) {
	var req struct {
		OrderID string `json:"order_id" binding:"required"`
		Rating  int    `json:"rating" binding:"required,min=1,max=5"`
		Comment string `json:"comment"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	uid := c.GetString("user_id")
	ctx := c.Request.Context()

	var restID string
	err := h.DB.QueryRow(ctx, `
		SELECT restaurant_id FROM orders WHERE id = $1 AND customer_id = $2 AND status = 'DELIVERED'
	`, req.OrderID, uid).Scan(&restID)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "only delivered orders can be reviewed"})
		return
	}

	_, err = h.DB.Exec(ctx, `
		INSERT INTO reviews (order_id, customer_id, restaurant_id, rating, comment)
		VALUES ($1, $2, $3, $4, $5)
	`, req.OrderID, uid, restID, req.Rating, req.Comment)
	if err != nil {
		c.JSON(http.StatusConflict, gin.H{"error": "order already reviewed"})
		return
	}
	_, _ = h.DB.Exec(ctx, `
		UPDATE restaurants SET avg_rating = (SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE restaurant_id = $1)
		WHERE id = $1
	`, restID)

	c.JSON(http.StatusCreated, gin.H{"status": "review_saved"})
}
