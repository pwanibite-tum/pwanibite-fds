package domain

import "time"

type User struct {
	ID           string    `json:"id"`
	FullName     string    `json:"full_name"`
	Email        string    `json:"email"`
	Phone        string    `json:"phone"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"`
	CreatedAt    time.Time `json:"created_at"`
}

type Restaurant struct {
	ID             string    `json:"id"`
	OwnerID        string    `json:"owner_id"`
	Name           string    `json:"name"`
	Description    string    `json:"description"`
	CuisineType    string    `json:"cuisine_type"`
	ContactName    string    `json:"contact_name"`
	PhoneNumber    string    `json:"phone_number"`
	City           string    `json:"city"`
	PostCode       string    `json:"post_code"`
	StreetAddress  string    `json:"street_address"`
	StreetAddress2 string    `json:"street_address_2"`
	BannerURL      string    `json:"banner_url"`
	LogoURL        string    `json:"logo_url"`
	DeliveryFeeKES float64   `json:"delivery_fee_kes"`
	OnboardingStep int       `json:"onboarding_step"`
	Lat            float64   `json:"lat"`
	Lng            float64   `json:"lng"`
	IsOpen         bool      `json:"is_open"`
	AvgRating      float64   `json:"avg_rating"`
	DistanceMeters *float64  `json:"distance_meters,omitempty"`
	CreatedAt      time.Time `json:"created_at"`
}

type MenuItem struct {
	ID           string    `json:"id"`
	RestaurantID string    `json:"restaurant_id"`
	Name         string    `json:"name"`
	Description  string    `json:"description"`
	Category     string    `json:"category"`
	PriceKES     float64   `json:"price_kes"`
	ImageURL     string    `json:"image_url"`
	InStock      bool      `json:"in_stock"`
	CreatedAt    time.Time `json:"created_at"`
}

type OrderItem struct {
	ID           string  `json:"id"`
	MenuItemID   string  `json:"menu_item_id"`
	ItemName     string  `json:"item_name"`
	Category     string  `json:"category"`
	ImageURL     string  `json:"image_url"`
	Quantity     int     `json:"quantity"`
	UnitPriceKES float64 `json:"unit_price_kes"`
}

type Order struct {
	ID              string      `json:"id"`
	CustomerID      string      `json:"customer_id"`
	CustomerName    string      `json:"customer_name,omitempty"`
	CustomerPhone   string      `json:"customer_phone,omitempty"`
	RestaurantID    string      `json:"restaurant_id"`
	RestaurantName  string      `json:"restaurant_name,omitempty"`
	Status          OrderStatus `json:"status"`
	SubtotalKES     float64     `json:"subtotal_kes"`
	DeliveryFeeKES  float64     `json:"delivery_fee_kes"`
	TotalKES        float64     `json:"total_kes"`
	DeliveryAddress string      `json:"delivery_address"`
	DeliveryLat     float64     `json:"delivery_lat"`
	DeliveryLng     float64     `json:"delivery_lng"`
	RiderID         *string     `json:"rider_id,omitempty"`
	RiderName       *string     `json:"rider_name,omitempty"`
	MpesaReceipt    *string     `json:"mpesa_receipt,omitempty"`
	CheckoutReqID   *string     `json:"checkout_request_id,omitempty"`
	Items           []OrderItem `json:"items"`
	CreatedAt       time.Time   `json:"created_at"`
	UpdatedAt       time.Time   `json:"updated_at"`
}

// MaskPIIForRider enforces Kenya Data Protection Act (2019) privacy minimization:
// delivery riders only see customer PII while an order is actively ready or in transit.
func (o *Order) MaskPIIForRider() {
	if o.Status != StatusReady && o.Status != StatusInTransit {
		o.CustomerPhone = "REDACTED (DPA 2019)"
		o.DeliveryAddress = "REDACTED AFTER DELIVERY"
		o.DeliveryLat = 0
		o.DeliveryLng = 0
	}
}
