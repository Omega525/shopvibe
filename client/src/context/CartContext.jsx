import { createContext, useContext, useEffect, useState } from 'react';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'shopvibe_cart_v1';

export function getFinalProductPrice(product) {
  const discount = Number(product.discountPercentage || 0);
  if (discount > 0) {
    return Math.round(product.price * (1 - discount / 100));
  }
  return product.price;
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  const addToCart = (product, size) => {
    const label = size ? `${product.title} (${size})` : product.title;
    const cartKey = `${product._id}-${size || 'default'}`;
    const unitPrice = getFinalProductPrice(product);

    setCart((prev) => {
      const exists = prev.find((i) => i.cartKey === cartKey);
      if (exists) {
        if (exists.quantity >= product.stock) {
          alert(`Only ${product.stock} units available in stock.`);
          return prev;
        }
        return prev.map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          cartKey,
          productId: product._id,
          title: label,
          price: unitPrice,
          stock: product.stock,
          image: product.images?.[0] || product.imageUrl,
          seller: product.seller || null,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQuantity = (cartKey, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.cartKey !== cartKey) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          if (item.stock && nextQty > item.stock) {
            alert(`Maximum stock reached (${item.stock} available).`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeCartItem = (cartKey) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const clearCart = () => setCart([]);

  const totalItems = cart.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = subtotal > 0 && subtotal < 499 ? 40 : 0;
  const totalPayable = subtotal + deliveryFee;

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateCartQuantity,
        removeCartItem,
        clearCart,
        totalItems,
        subtotal,
        deliveryFee,
        totalPayable,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}