package handler

import (
	"context"
	"log/slog"
	"math"
	"os"
	"strings"
	"time"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/notify"
)

func resolvePublicAssetURL(raw string) string {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return ""
	}
	if strings.HasPrefix(raw, "http://") || strings.HasPrefix(raw, "https://") {
		return raw
	}
	base := strings.TrimRight(os.Getenv("BACKEND_PUBLIC_URL"), "/")
	if base == "" {
		base = "https://pwanibite-api.onrender.com"
	}
	if !strings.HasPrefix(raw, "/") {
		raw = "/" + raw
	}
	return base + raw
}

func shortOrderNumber(orderID string) string {
	clean := strings.ReplaceAll(orderID, "-", "")
	if len(clean) >= 8 {
		return strings.ToUpper(clean[:8])
	}
	return strings.ToUpper(clean)
}

// sendReceiptAsync queries PostgreSQL and dispatches both the branded HTML email receipt
// and the WhatsApp order confirmation in the background so payment callbacks return immediately.
func (h *Handler) sendReceiptAsync(orderID, mpesaReceipt string) {
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Second)
	defer cancel()

	var (
		customerName    string
		customerEmail   string
		customerPhone   string
		restaurantName  string
		bannerURL       string
		deliveryAddress string
		subtotalF       float64
		deliveryFeeF    float64
		totalF          float64
	)

	err := h.DB.QueryRow(ctx, `
		SELECT u.full_name, u.email, COALESCE(u.phone, ''), r.name, COALESCE(r.banner_url, ''),
		       o.delivery_address, o.subtotal_kes, o.delivery_fee_kes, o.total_kes
		FROM orders o
		JOIN users u ON u.id = o.customer_id
		JOIN restaurants r ON r.id = o.restaurant_id
		WHERE o.id = $1
	`, orderID).Scan(
		&customerName, &customerEmail, &customerPhone, &restaurantName, &bannerURL,
		&deliveryAddress, &subtotalF, &deliveryFeeF, &totalF,
	)
	if err != nil {
		slog.Error("order notification lookup failed", "order_id", orderID, "error", err)
		return
	}

	var items []notify.OrderItemData
	rows, err := h.DB.Query(ctx, `
		SELECT oi.item_name, oi.quantity, oi.unit_price_kes, COALESCE(mi.image_url, '')
		FROM order_items oi
		LEFT JOIN menu_items mi ON mi.id = oi.menu_item_id
		WHERE oi.order_id = $1
	`, orderID)
	if err != nil {
		// Fallback if schema omits menu_item_id foreign key
		rows, err = h.DB.Query(ctx, `
			SELECT item_name, quantity, unit_price_kes, ''
			FROM order_items WHERE order_id = $1
		`, orderID)
	}
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var (
				name      string
				qty       int
				unitF     float64
				itemImg   string
			)
			if rows.Scan(&name, &qty, &unitF, &itemImg) == nil {
				unitKES := int(math.Round(unitF))
				items = append(items, notify.OrderItemData{
					Name:         name,
					ImageURL:     resolvePublicAssetURL(itemImg),
					Quantity:     qty,
					UnitPriceKES: unitKES,
					LineTotalKES: unitKES * qty,
				})
			}
		}
	}

	payMethod := "M-Pesa Express"
	if strings.HasPrefix(strings.ToUpper(mpesaReceipt), "CARD") {
		payMethod = "Card Payment"
	}

	payload := notify.OrderEmailData{
		OrderNumber:        shortOrderNumber(orderID),
		CustomerName:       customerName,
		CustomerEmail:      customerEmail,
		CustomerPhone:      customerPhone,
		RestaurantName:     restaurantName,
		RestaurantImageURL: resolvePublicAssetURL(bannerURL),
		DeliveryAddress:    deliveryAddress,
		PaymentMethod:      payMethod,
		PaymentReceipt:     mpesaReceipt,
		SubtotalKES:        int(math.Round(subtotalF)),
		DeliveryFeeKES:     int(math.Round(deliveryFeeF)),
		TotalKES:           int(math.Round(totalF)),
		Items:              items,
	}

	if err := notify.SendOrderConfirmationEmail(payload); err != nil {
		slog.Warn("order confirmation email failed", "order_id", orderID, "to", customerEmail, "error", err)
	} else {
		slog.Info("order confirmation email sent", "order_id", orderID, "to", customerEmail)
	}

	if err := notify.SendWhatsAppOrderConfirmed(payload); err != nil {
		slog.Warn("order confirmation whatsapp failed", "order_id", orderID, "to", customerPhone, "error", err)
	} else if strings.TrimSpace(customerPhone) != "" {
		slog.Info("order confirmation whatsapp dispatched", "order_id", orderID, "to", customerPhone)
	}
}

// sendStatusWhatsAppAsync sends WhatsApp updates when a rider picks up or delivers an order.
func (h *Handler) sendStatusWhatsAppAsync(orderID, status string) {
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	var (
		customerPhone  string
		restaurantName string
		bannerURL      string
		totalF         float64
	)

	err := h.DB.QueryRow(ctx, `
		SELECT COALESCE(u.phone, ''), r.name, COALESCE(r.banner_url, ''), o.total_kes
		FROM orders o
		JOIN users u ON u.id = o.customer_id
		JOIN restaurants r ON r.id = o.restaurant_id
		WHERE o.id = $1
	`, orderID).Scan(&customerPhone, &restaurantName, &bannerURL, &totalF)
	if err != nil {
		slog.Warn("whatsapp status lookup failed", "order_id", orderID, "error", err)
		return
	}

	if err := notify.SendWhatsAppOrderStatus(
		customerPhone,
		shortOrderNumber(orderID),
		restaurantName,
		status,
		int(math.Round(totalF)),
		resolvePublicAssetURL(bannerURL),
	); err != nil {
		slog.Warn("whatsapp status update failed", "order_id", orderID, "status", status, "error", err)
	}
}
