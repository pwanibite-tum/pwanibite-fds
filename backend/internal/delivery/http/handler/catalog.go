package handler

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"github.com/arusei-engineering/tum-food-delivery/backend/internal/domain"
	"github.com/gin-gonic/gin"
)

func (h *Handler) ListRestaurants(c *gin.Context) {
	city := c.Query("city")
	latStr := c.Query("lat")
	lngStr := c.Query("lng")

	var restaurants []domain.Restaurant
	ctx := c.Request.Context()

	if latStr != "" && lngStr != "" {
		lat, err1 := strconv.ParseFloat(latStr, 64)
		lng, err2 := strconv.ParseFloat(lngStr, 64)
		if err1 == nil && err2 == nil {
			rows, err := h.DB.Query(ctx, `
				SELECT id, owner_id, name, description, cuisine_type, contact_name, phone_number,
				       city, post_code, street_address, street_address_2, banner_url, logo_url,
				       delivery_fee_kes, onboarding_step,
				       ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
				       is_open, avg_rating,
				       ST_Distance(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS dist,
				       created_at
				FROM restaurants
				WHERE is_open = TRUE
				ORDER BY dist ASC
			`, lng, lat)
			if err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to query nearby restaurants"})
				return
			}
			defer rows.Close()
			for rows.Next() {
				var r domain.Restaurant
				var dist float64
				if err := rows.Scan(&r.ID, &r.OwnerID, &r.Name, &r.Description, &r.CuisineType,
					&r.ContactName, &r.PhoneNumber, &r.City, &r.PostCode, &r.StreetAddress,
					&r.StreetAddress2, &r.BannerURL, &r.LogoURL, &r.DeliveryFeeKES,
					&r.OnboardingStep, &r.Lat, &r.Lng, &r.IsOpen, &r.AvgRating, &dist, &r.CreatedAt); err == nil {
					r.DistanceMeters = &dist
					restaurants = append(restaurants, r)
				}
			}
			if restaurants == nil {
				restaurants = []domain.Restaurant{}
			}
			c.JSON(http.StatusOK, gin.H{"restaurants": restaurants})
			return
		}
	}

	rows, err := h.DB.Query(ctx, `
		SELECT id, owner_id, name, description, cuisine_type, contact_name, phone_number,
		       city, post_code, street_address, street_address_2, banner_url, logo_url,
		       delivery_fee_kes, onboarding_step,
		       ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
		       is_open, avg_rating, created_at
		FROM restaurants
		WHERE ($1 = '' OR LOWER(city) LIKE LOWER('%' || $1 || '%'))
		ORDER BY avg_rating DESC, created_at DESC
	`, city)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to list restaurants"})
		return
	}
	defer rows.Close()

	for rows.Next() {
		var r domain.Restaurant
		if err := rows.Scan(&r.ID, &r.OwnerID, &r.Name, &r.Description, &r.CuisineType,
			&r.ContactName, &r.PhoneNumber, &r.City, &r.PostCode, &r.StreetAddress,
			&r.StreetAddress2, &r.BannerURL, &r.LogoURL, &r.DeliveryFeeKES,
			&r.OnboardingStep, &r.Lat, &r.Lng, &r.IsOpen, &r.AvgRating, &r.CreatedAt); err == nil {
			restaurants = append(restaurants, r)
		}
	}
	if restaurants == nil {
		restaurants = []domain.Restaurant{}
	}
	c.JSON(http.StatusOK, gin.H{"restaurants": restaurants})
}

func (h *Handler) GetRestaurant(c *gin.Context) {
	id := c.Param("id")
	var r domain.Restaurant
	err := h.DB.QueryRow(c.Request.Context(), `
		SELECT id, owner_id, name, description, cuisine_type, contact_name, phone_number,
		       city, post_code, street_address, street_address_2, banner_url, logo_url,
		       delivery_fee_kes, onboarding_step,
		       ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
		       is_open, avg_rating, created_at
		FROM restaurants WHERE id = $1
	`, id).Scan(&r.ID, &r.OwnerID, &r.Name, &r.Description, &r.CuisineType,
		&r.ContactName, &r.PhoneNumber, &r.City, &r.PostCode, &r.StreetAddress,
		&r.StreetAddress2, &r.BannerURL, &r.LogoURL, &r.DeliveryFeeKES,
		&r.OnboardingStep, &r.Lat, &r.Lng, &r.IsOpen, &r.AvgRating, &r.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "restaurant not found"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"restaurant": r})
}

func (h *Handler) GetMyRestaurant(c *gin.Context) {
	uid := c.GetString("user_id")
	var r domain.Restaurant
	err := h.DB.QueryRow(c.Request.Context(), `
		SELECT id, owner_id, name, description, cuisine_type, contact_name, phone_number,
		       city, post_code, street_address, street_address_2, banner_url, logo_url,
		       delivery_fee_kes, onboarding_step,
		       ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng,
		       is_open, avg_rating, created_at
		FROM restaurants WHERE owner_id = $1 LIMIT 1
	`, uid).Scan(&r.ID, &r.OwnerID, &r.Name, &r.Description, &r.CuisineType,
		&r.ContactName, &r.PhoneNumber, &r.City, &r.PostCode, &r.StreetAddress,
		&r.StreetAddress2, &r.BannerURL, &r.LogoURL, &r.DeliveryFeeKES,
		&r.OnboardingStep, &r.Lat, &r.Lng, &r.IsOpen, &r.AvgRating, &r.CreatedAt)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "no restaurant registered yet"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"restaurant": r})
}

type upsertRestaurantReq struct {
	Name           string  `json:"name" binding:"required"`
	Description    string  `json:"description"`
	CuisineType    string  `json:"cuisine_type"`
	ContactName    string  `json:"contact_name"`
	PhoneNumber    string  `json:"phone_number"`
	City           string  `json:"city"`
	PostCode       string  `json:"post_code"`
	StreetAddress  string  `json:"street_address"`
	StreetAddress2 string  `json:"street_address_2"`
	BannerURL      string  `json:"banner_url"`
	LogoURL        string  `json:"logo_url"`
	DeliveryFeeKES float64 `json:"delivery_fee_kes"`
	OnboardingStep int     `json:"onboarding_step"`
	Lat            float64 `json:"lat"`
	Lng            float64 `json:"lng"`
	IsOpen         *bool   `json:"is_open"`
}

func (h *Handler) UpsertMyRestaurant(c *gin.Context) {
	var req upsertRestaurantReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	uid := c.GetString("user_id")
	if req.Lat == 0 && req.Lng == 0 {
		req.Lat, req.Lng = -4.0369, 39.6695 // Default Tudor / TUM Mombasa
	}
	if req.City == "" {
		req.City = "Mombasa"
	}
	if req.OnboardingStep == 0 {
		req.OnboardingStep = 3
	}
	isOpen := true
	if req.IsOpen != nil {
		isOpen = *req.IsOpen
	}

	var existingID string
	err := h.DB.QueryRow(c.Request.Context(), `SELECT id FROM restaurants WHERE owner_id = $1 LIMIT 1`, uid).Scan(&existingID)
	if err != nil {
		var newID string
		err = h.DB.QueryRow(c.Request.Context(), `
			INSERT INTO restaurants (
				owner_id, name, description, cuisine_type, contact_name, phone_number,
				city, post_code, street_address, street_address_2, banner_url, logo_url,
				delivery_fee_kes, onboarding_step, location, is_open
			) VALUES (
				$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
				ST_SetSRID(ST_MakePoint($15, $16), 4326)::geography, $17
			) RETURNING id
		`, uid, req.Name, req.Description, req.CuisineType, req.ContactName, req.PhoneNumber,
			req.City, req.PostCode, req.StreetAddress, req.StreetAddress2, req.BannerURL, req.LogoURL,
			req.DeliveryFeeKES, req.OnboardingStep, req.Lng, req.Lat, isOpen).Scan(&newID)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create restaurant"})
			return
		}
		// Promote user to vendor if registering via Partner Join flow
		_, _ = h.DB.Exec(c.Request.Context(), `UPDATE users SET role = 'vendor' WHERE id = $1 AND role = 'customer'`, uid)
		c.JSON(http.StatusCreated, gin.H{"id": newID, "status": "created"})
		return
	}

	_, err = h.DB.Exec(c.Request.Context(), `
		UPDATE restaurants SET
			name=$1, description=$2, cuisine_type=$3, contact_name=$4, phone_number=$5,
			city=$6, post_code=$7, street_address=$8, street_address_2=$9, banner_url=$10,
			logo_url=$11, delivery_fee_kes=$12, onboarding_step=$13,
			location=ST_SetSRID(ST_MakePoint($14, $15), 4326)::geography,
			is_open=$16, updated_at=NOW()
		WHERE id=$17
	`, req.Name, req.Description, req.CuisineType, req.ContactName, req.PhoneNumber,
		req.City, req.PostCode, req.StreetAddress, req.StreetAddress2, req.BannerURL,
		req.LogoURL, req.DeliveryFeeKES, req.OnboardingStep, req.Lng, req.Lat, isOpen, existingID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update restaurant"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"id": existingID, "status": "updated"})
}

func (h *Handler) ListMenu(c *gin.Context) {
	restID := c.Param("id")
	ctx := c.Request.Context()
	cacheKey := "menu:" + restID

	if cached, err := h.Redis.Get(ctx, cacheKey).Result(); err == nil {
		var items []domain.MenuItem
		if json.Unmarshal([]byte(cached), &items) == nil {
			c.JSON(http.StatusOK, gin.H{"items": items, "cached": true})
			return
		}
	}

	rows, err := h.DB.Query(ctx, `
		SELECT id, restaurant_id, name, description, category, price_kes, image_url, in_stock, created_at
		FROM menu_items WHERE restaurant_id = $1 ORDER BY category, name
	`, restID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to load menu"})
		return
	}
	defer rows.Close()

	items := []domain.MenuItem{}
	for rows.Next() {
		var m domain.MenuItem
		if err := rows.Scan(&m.ID, &m.RestaurantID, &m.Name, &m.Description, &m.Category,
			&m.PriceKES, &m.ImageURL, &m.InStock, &m.CreatedAt); err == nil {
			items = append(items, m)
		}
	}

	if b, err := json.Marshal(items); err == nil {
		_ = h.Redis.Set(ctx, cacheKey, b, 5*time.Minute).Err()
	}
	c.JSON(http.StatusOK, gin.H{"items": items, "cached": false})
}

type menuItemReq struct {
	Name        string  `json:"name" binding:"required"`
	Description string  `json:"description"`
	Category    string  `json:"category" binding:"required"`
	PriceKES    float64 `json:"price_kes" binding:"required,gt=0"`
	ImageURL    string  `json:"image_url"`
	InStock     *bool   `json:"in_stock"`
}

func (h *Handler) CreateMenuItem(c *gin.Context) {
	var req menuItemReq
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	uid := c.GetString("user_id")
	var restID string
	if err := h.DB.QueryRow(c.Request.Context(), `SELECT id FROM restaurants WHERE owner_id = $1 LIMIT 1`, uid).Scan(&restID); err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "vendor has no restaurant"})
		return
	}
	inStock := true
	if req.InStock != nil {
		inStock = *req.InStock
	}

	var item domain.MenuItem
	err := h.DB.QueryRow(c.Request.Context(), `
		INSERT INTO menu_items (restaurant_id, name, description, category, price_kes, image_url, in_stock)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
		RETURNING id, restaurant_id, name, description, category, price_kes, image_url, in_stock, created_at
	`, restID, req.Name, req.Description, req.Category, req.PriceKES, req.ImageURL, inStock).
		Scan(&item.ID, &item.RestaurantID, &item.Name, &item.Description, &item.Category,
			&item.PriceKES, &item.ImageURL, &item.InStock, &item.CreatedAt)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create menu item"})
		return
	}

	_ = h.Redis.Del(c.Request.Context(), "menu:"+restID).Err()
	c.JSON(http.StatusCreated, gin.H{"item": item})
}

func (h *Handler) ToggleMenuStock(c *gin.Context) {
	itemID := c.Param("id")
	uid := c.GetString("user_id")

	var body struct {
		InStock bool `json:"in_stock"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var restID string
	err := h.DB.QueryRow(c.Request.Context(), `
		UPDATE menu_items m SET in_stock = $1, updated_at = NOW()
		FROM restaurants r
		WHERE m.id = $2 AND m.restaurant_id = r.id AND r.owner_id = $3
		RETURNING m.restaurant_id
	`, body.InStock, itemID, uid).Scan(&restID)
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "menu item not found or unauthorized"})
		return
	}

	_ = h.Redis.Del(c.Request.Context(), "menu:"+restID).Err()
	h.Hub.Broadcast("restaurant:"+restID, gin.H{
		"event": "menu:stock_updated", "item_id": itemID, "in_stock": body.InStock,
	})
	c.JSON(http.StatusOK, gin.H{"id": itemID, "in_stock": body.InStock})
}
