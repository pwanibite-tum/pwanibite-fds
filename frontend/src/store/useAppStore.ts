import { create } from "zustand";
import { CartItem, MenuItem, User } from "../types";

interface AppState {
  user: User | null;
  token: string | null;
  cart: CartItem[];
  cartRestaurantId: string | null;
  setAuth: (user: User, token: string) => void;
  updateUser: (patch: Partial<User>) => void;
  logout: () => void;
  addToCart: (item: MenuItem) => void;
  updateQty: (itemId: string, delta: number) => void;
  clearCart: () => void;
}

const savedUser = localStorage.getItem("fds_user");
const savedToken = localStorage.getItem("fds_token");

export const useAppStore = create<AppState>((set, get) => ({
  user: savedUser ? (JSON.parse(savedUser) as User) : null,
  token: savedToken,
  cart: [],
  cartRestaurantId: null,

  setAuth: (user, token) => {
    localStorage.setItem("fds_user", JSON.stringify(user));
    localStorage.setItem("fds_token", token);
    set({ user, token });
  },

  updateUser: (patch) => {
    const current = get().user;
    if (!current) return;
    const updated = { ...current, ...patch };
    localStorage.setItem("fds_user", JSON.stringify(updated));
    set({ user: updated });
  },

  logout: () => {
    localStorage.removeItem("fds_user");
    localStorage.removeItem("fds_token");
    set({ user: null, token: null, cart: [], cartRestaurantId: null });
  },

  addToCart: (item) => {
    const { cart, cartRestaurantId } = get();
    if (cartRestaurantId && cartRestaurantId !== item.restaurant_id) {
      set({
        cart: [{ item, quantity: 1 }],
        cartRestaurantId: item.restaurant_id,
      });
      return;
    }
    const existing = cart.find((c) => c.item.id === item.id);
    if (existing) {
      set({
        cart: cart.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        ),
        cartRestaurantId: item.restaurant_id,
      });
    } else {
      set({
        cart: [...cart, { item, quantity: 1 }],
        cartRestaurantId: item.restaurant_id,
      });
    }
  },

  updateQty: (itemId, delta) => {
    const updated = get()
      .cart.map((c) =>
        c.item.id === itemId ? { ...c, quantity: c.quantity + delta } : c
      )
      .filter((c) => c.quantity > 0);
    set({
      cart: updated,
      cartRestaurantId: updated.length ? get().cartRestaurantId : null,
    });
  },

  clearCart: () => set({ cart: [], cartRestaurantId: null }),
}));
