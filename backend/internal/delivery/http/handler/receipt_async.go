package handler

import (
	"context"
	"log/slog"
	"time"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/infrastructure/mailer"
)

// sendReceiptAsync queries PostgreSQL and dispatches a Glovo/Uber Eats-style HTML email receipt
// in the background so Safaricom's Daraja webhook receives HTTP 200 immediately.
func (h *Handler) sendReceiptAsync(orderID, mpesaReceipt string) {
	if h.Mailer == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	var data mailer.OrderReceiptData
	data.OrderID = orderID
	data.MpesaReceipt = mpesaReceipt

	err := h.DB.QueryRow(ctx, `
		SELECT u.full_name, u.email, r.name, o.delivery_address,
		       o.subtotal_kes, o.delivery_fee_kes, o.total_kes
		FROM orders o
		JOIN users u ON u.id = o.customer_id
		JOIN restaurants r ON r.id = o.restaurant_id
		WHERE o.id = $1
	`, orderID).Scan(
		&data.CustomerName, &data.CustomerEmail, &data.RestaurantName,
		&data.DeliveryAddress, &data.SubtotalKES, &data.DeliveryFeeKES, &data.TotalKES,
	)
	if err != nil {
		slog.Error("receipt lookup failed", "order_id", orderID, "error", err)
		return
	}

	rows, err := h.DB.Query(ctx, `
		SELECT item_name, quantity, unit_price_kes
		FROM order_items WHERE order_id = $1
	`, orderID)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var it mailer.ReceiptItem
			if rows.Scan(&it.Name, &it.Quantity, &it.UnitPrice) == nil {
				it.LineTotal = it.UnitPrice * float64(it.Quantity)
				data.Items = append(data.Items, it)
			}
		}
	}

	_ = h.Mailer.SendOrderReceipt(data)
}
