export type UserRole = "customer" | "vendor" | "rider" | "admin";

export type OrderStatus =
  | "PLACED"
  | "PAID"
  | "PREPARING"
  | "READY"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "CANCELLED";

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface Restaurant {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  cuisine_type: string;
  contact_name: string;
  phone_number: string;
  city: string;
  post_code: string;
  street_address: string;
  street_address_2: string;
  banner_url: string;
  logo_url: string;
  delivery_fee_kes: number;
  onboarding_step: number;
  lat: number;
  lng: number;
  is_open: boolean;
  avg_rating: number;
  distance_meters?: number;
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  price_kes: number;
  image_url: string;
  in_stock: boolean;
}

export interface CartItem {
  item: MenuItem;
  quantity: number;
}

export interface OrderItem {
  id: string;
  menu_item_id: string;
  item_name: string;
  category: string;
  image_url: string;
  quantity: number;
  unit_price_kes: number;
}

export interface Order {
  id: string;
  customer_id: string;
  customer_name?: string;
  customer_phone?: string;
  restaurant_id: string;
  restaurant_name?: string;
  status: OrderStatus;
  subtotal_kes: number;
  delivery_fee_kes: number;
  total_kes: number;
  delivery_address: string;
  delivery_lat: number;
  delivery_lng: number;
  rider_id?: string | null;
  rider_name?: string | null;
  mpesa_receipt?: string | null;
  checkout_request_id?: string | null;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
}

export interface VendorAnalytics {
  total_orders: number;
  total_revenue_kes: number;
  top_items: {
    name: string;
    sold: number;
    revenue_kes: number;
  }[];
}
