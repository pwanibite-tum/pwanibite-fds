package main

import (
	"context"
	"fmt"
	"log"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"golang.org/x/crypto/bcrypt"
)

func main() {
	_ = godotenv.Load()
	ctx := context.Background()

	pool, err := pgxpool.New(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	hash, _ := bcrypt.GenerateFromPassword([]byte("Password123!"), 12)
	pw := string(hash)

	users := []struct{ name, email, phone, role string }{
		{"Arusei Ian Kipkurui", "ian@tumfds.ac.ke", "254712345001", "admin"},
		{"Mama Pwani Kitchen", "vendor@tumfds.ac.ke", "254712345002", "vendor"},
		{"Juma Boda Rider", "rider@tumfds.ac.ke", "254712345003", "rider"},
		{"TUM Student Diner", "student@tumfds.ac.ke", "254712345004", "customer"},
	}

	ids := map[string]string{}
	for _, u := range users {
		var id string
		err := pool.QueryRow(ctx, `
			INSERT INTO users (full_name, email, phone, password_hash, role)
			VALUES ($1, $2, $3, $4, $5::user_role)
			ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
			RETURNING id
		`, u.name, u.email, u.phone, pw, u.role).Scan(&id)
		if err != nil {
			log.Fatalf("seed user %s: %v", u.email, err)
		}
		ids[u.role] = id
	}

	// Seed Rider PostGIS location near TUM Tudor Gate
	_, _ = pool.Exec(ctx, `
		INSERT INTO rider_profiles (user_id, vehicle_type, plate_number, is_available, current_location)
		VALUES ($1, 'motorbike', 'KMGA 402T', TRUE, ST_SetSRID(ST_MakePoint(39.6698, -4.0372), 4326)::geography)
		ON CONFLICT (user_id) DO NOTHING
	`, ids["rider"])

	// Seed 2 Mombasa Tudor Eateries
	var rest1ID, rest2ID string
	_ = pool.QueryRow(ctx, `
		INSERT INTO restaurants (owner_id, name, description, cuisine_type, contact_name, phone_number, city, street_address, delivery_fee_kes, location, avg_rating)
		VALUES ($1, 'Tudor Swahili Dishes', 'Authentic Mombasa biryani, pilau, and coastal grills near TUM.', 'Swahili Coastal', 'Amina Hassan', '254712345002', 'Mombasa', 'Tom Mboya Avenue, Tudor', 80.00, ST_SetSRID(ST_MakePoint(39.6692, -4.0365), 4326)::geography, 4.80)
		RETURNING id
	`, ids["vendor"]).Scan(&rest1ID)

	_ = pool.QueryRow(ctx, `
		INSERT INTO restaurants (owner_id, name, description, cuisine_type, contact_name, phone_number, city, street_address, delivery_fee_kes, location, avg_rating)
		VALUES ($1, 'Pwani Campus Grill', 'Fresh chapati wraps, shawarma, and cold passion juice.', 'Fast Food & Grill', 'Amina Hassan', '254712345002', 'Mombasa', 'Tudor Mwisho Road', 100.00, ST_SetSRID(ST_MakePoint(39.6675, -4.0389), 4326)::geography, 4.60)
		RETURNING id
	`, ids["vendor"]).Scan(&rest2ID)

	menuSeed := []struct {
		restID, name, desc, cat string
		price                   float64
	}{
		{rest1ID, "Chicken Biryani Special", "Fragrant spiced basmati rice with tender coastal chicken", "Main Dishes", 380},
		{rest1ID, "Beef Pilau & Kachumbari", "Traditional Mombasa beef pilau served hot", "Main Dishes", 280},
		{rest1ID, "Viazi Karai & Ukwaju", "Crispy spiced potatoes with tamarind sauce", "Snacks", 120},
		{rest1ID, "Fresh Tamarind Juice", "Chilled coastal ukwaju drink (500ml)", "Drinks", 100},
		{rest2ID, "Chicken Shawarma Roll", "Grilled chicken wrap with garlic mayo", "Wraps", 250},
		{rest2ID, "Chapati Beef Stew", "Two soft layered chapatis with rich beef stew", "Main Dishes", 220},
	}

	for _, m := range menuSeed {
		if m.restID == "" {
			continue
		}
		_, _ = pool.Exec(ctx, `
			INSERT INTO menu_items (restaurant_id, name, description, category, price_kes, in_stock)
			VALUES ($1, $2, $3, $4, $5, TRUE)
		`, m.restID, m.name, m.desc, m.cat, m.price)
	}

	_, _ = pool.Exec(ctx, `
		UPDATE restaurants SET banner_url = 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1000&q=80' WHERE name = 'Tudor Swahili Dishes';
		UPDATE restaurants SET banner_url = 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=1000&q=80' WHERE name = 'Pwani Campus Grill';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=600&q=80' WHERE name = 'Chicken Biryani Special';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?auto=format&fit=crop&w=600&q=80' WHERE name = 'Beef Pilau & Kachumbari';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=600&q=80' WHERE name = 'Viazi Karai & Ukwaju';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1621263764928-df1444c5e859?auto=format&fit=crop&w=600&q=80' WHERE name = 'Fresh Tamarind Juice';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?auto=format&fit=crop&w=600&q=80' WHERE name = 'Chicken Shawarma Roll';
		UPDATE menu_items SET image_url = 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80' WHERE name = 'Chapati Beef Stew';
	`)
	fmt.Println("Seeded Mombasa demo data! Test login password for all accounts: Password123!")
	fmt.Println("Accounts: admin@ -> ian@tumfds.ac.ke | vendor@tumfds.ac.ke | rider@tumfds.ac.ke | student@tumfds.ac.ke")
}
