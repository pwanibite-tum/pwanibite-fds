package domain

import "testing"

func TestOrderStateMachine(t *testing.T) {
	tests := []struct {
		name string
		from OrderStatus
		to   OrderStatus
		want bool
	}{
		{"placed to paid", StatusPlaced, StatusPaid, true},
		{"paid to preparing", StatusPaid, StatusPreparing, true},
		{"preparing to ready", StatusPreparing, StatusReady, true},
		{"ready to in_transit", StatusReady, StatusInTransit, true},
		{"in_transit to delivered", StatusInTransit, StatusDelivered, true},
		{"reject skipping payment", StatusPlaced, StatusPreparing, false},
		{"reject reversing delivered", StatusDelivered, StatusInTransit, false},
		{"reject cancelling in transit", StatusInTransit, StatusCancelled, false},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := CanTransition(tc.from, tc.to); got != tc.want {
				t.Fatalf("CanTransition(%s, %s) = %v, want %v", tc.from, tc.to, got, tc.want)
			}
		})
	}
}
