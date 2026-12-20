import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchProductBySlug } from "../services/products";
import type { Product } from "../types/catalog";
import type { CartItem } from "../types/order";

const CART_STORAGE_KEY = "kamal_medical_mern_cart_v1";

export interface CartContextValue {
  items: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  toastMessage: string | null;
  addToCart: (product: Product, quantity?: number) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  revalidateCart: () => Promise<CartItem[]>;
}

export const CartContext = createContext<CartContextValue | null>(null);

function loadStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item.productId === "string" &&
        typeof item.slug === "string" &&
        typeof item.quantity === "number" &&
        item.quantity >= 1
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadStoredCart);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        showToast("This medicine is currently out of stock.");
        return;
      }
      const safeQty = Math.max(1, Math.min(100, Math.floor(quantity)));
      setItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          const nextQty = Math.min(
            product.stock,
            100,
            existing.quantity + safeQty
          );
          return prev.map((i) =>
            i.productId === product.id
              ? {
                  ...i,
                  name: product.name,
                  price: product.price,
                  mrp: product.mrp,
                  stock: product.stock,
                  imageUrl: product.imageUrl,
                  isAvailable: true,
                  quantity: nextQty,
                }
              : i
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            sku: product.sku,
            brand: product.brand,
            imageUrl: product.imageUrl,
            mrp: product.mrp,
            price: product.price,
            stock: product.stock,
            quantity: Math.min(product.stock, safeQty),
            isAvailable: true,
          },
        ];
      });
      showToast(`Added "${product.name}" to cart.`);
    },
    [showToast]
  );

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    const safeQty = Math.floor(quantity);
    if (safeQty <= 0) {
      setItems((prev) => prev.filter((i) => i.productId !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId
          ? {
              ...i,
              quantity: Math.min(Math.max(1, safeQty), Math.max(1, i.stock), 100),
            }
          : i
      )
    );
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const revalidateCart = useCallback(async (): Promise<CartItem[]> => {
    if (items.length === 0) return [];
    const updated = await Promise.all(
      items.map(async (item): Promise<CartItem> => {
        try {
          const res = await fetchProductBySlug(item.slug);
          const live = res.product;
          return {
            ...item,
            name: live.name,
            sku: live.sku,
            brand: live.brand,
            imageUrl: live.imageUrl,
            mrp: live.mrp,
            price: live.price,
            stock: live.stock,
            isAvailable: live.stock > 0,
            quantity:
              live.stock > 0 ? Math.min(item.quantity, live.stock, 100) : item.quantity,
          };
        } catch {
          return {
            ...item,
            stock: 0,
            isAvailable: false,
          };
        }
      })
    );
    setItems(updated);
    return updated;
  }, [items]);

  const cartCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const cartSubtotal = useMemo(
    () =>
      Math.round(
        (items.reduce((sum, i) => sum + i.price * i.quantity, 0) +
          Number.EPSILON) *
          100
      ) / 100,
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      cartCount,
      cartSubtotal,
      toastMessage,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      revalidateCart,
    }),
    [
      addToCart,
      cartCount,
      cartSubtotal,
      clearCart,
      items,
      removeFromCart,
      revalidateCart,
      toastMessage,
      updateQuantity,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
