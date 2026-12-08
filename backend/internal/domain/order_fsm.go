package domain

import "errors"

type OrderStatus string

const (
	StatusAwaitingPayment OrderStatus = "AWAITING_PAYMENT"
	StatusPlaced          OrderStatus = "PLACED"
	StatusPaid            OrderStatus = "PAID"
	StatusPreparing       OrderStatus = "PREPARING"
	StatusReady           OrderStatus = "READY"
	StatusInTransit       OrderStatus = "IN_TRANSIT"
	StatusDelivered       OrderStatus = "DELIVERED"
	StatusCancelled       OrderStatus = "CANCELLED"
)

var ErrInvalidStatusTransition = errors.New("invalid order status transition")

var allowedTransitions = map[OrderStatus][]OrderStatus{
	StatusAwaitingPayment: {StatusPaid, StatusCancelled},
	StatusPlaced:          {StatusPaid, StatusCancelled},
	StatusPaid:            {StatusPreparing, StatusCancelled},
	StatusPreparing:       {StatusReady},
	StatusReady:           {StatusInTransit},
	StatusInTransit:       {StatusDelivered},
	StatusDelivered:       {},
	StatusCancelled:       {},
}

func CanTransition(from, to OrderStatus) bool {
	targets, ok := allowedTransitions[from]
	if !ok {
		return false
	}
	for _, allowed := range targets {
		if allowed == to {
			return true
		}
	}
	return false
}
