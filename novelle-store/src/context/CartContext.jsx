import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { cartLineKey } from "../utils/productSizes";

// تطبيع سطر سلة محفوظ: السطور القديمة من غير مقاس بتفضل شغالة،
// وكل سطر بياخد cartKey = المنتج + المقاس.
function normalizeCartItem(item) {
  if (!item || typeof item !== "object") return null;

  const productId = item.productCode || item.id;
  if (!productId) return null;

  const sizeId = item.sizeId || null;

  return {
    ...item,
    id: productId,
    productCode: productId,
    type: item.type || "product",
    collectionId: item.collectionId || null,
    sizeId,
    sizeLabel: item.sizeLabel || null,
    cartKey: item.cartKey || cartLineKey(productId, sizeId),
    quantity: Math.max(1, Number(item.quantity) || 1),
  };
}

const CartContext = createContext();

export function CartProvider({ children }) {
  // LOAD CART FROM LOCAL STORAGE
  const [cartItems, setCartItems] = useState(() => {
    try {
      const savedCart = localStorage.getItem("novelle-cart");
      const parsed = savedCart ? JSON.parse(savedCart) : [];
      return Array.isArray(parsed)
        ? parsed.map(normalizeCartItem).filter(Boolean)
        : [];
    } catch (error) {
      console.error("Failed to load cart:", error);
      return [];
    }
  });

  // LOAD APPLIED COUPON
  const [appliedCoupon, setAppliedCoupon] = useState(() => {
    try {
      const savedCoupon = localStorage.getItem("novelle-coupon");
      return savedCoupon ? JSON.parse(savedCoupon) : null;
    } catch (error) {
      console.error("Failed to load coupon:", error);
      return null;
    }
  });

  // SAVE CART
  useEffect(() => {
    localStorage.setItem(
      "novelle-cart",
      JSON.stringify(cartItems)
    );
  }, [cartItems]);

  // SAVE COUPON
  useEffect(() => {
    if (appliedCoupon) {
      localStorage.setItem(
        "novelle-coupon",
        JSON.stringify(appliedCoupon)
      );
    } else {
      localStorage.removeItem("novelle-coupon");
    }
  }, [appliedCoupon]);

  // REMOVE APPLIED COUPON
  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  // APPLY COUPON
  const applyCoupon = (couponData) => {
    if (
      !couponData ||
      !couponData.code ||
      Number(couponData.discountAmount) <= 0
    ) {
      return false;
    }

    setAppliedCoupon({
      code: couponData.code.toUpperCase(),
      discountAmount: Number(couponData.discountAmount),
    });

    return true;
  };

  // ADD TO CART
  const addToCart = (product, quantity = 1) => {
    const productId = product.id || product.productCode;

    if (!productId || quantity < 1) return;

    // ما نزودش عن المخزون المتاح لو معروف
    const stock = Number(product.stock);
    const maxQuantity =
      Number.isFinite(stock) && stock >= 0 ? Math.floor(stock) : Infinity;

    if (maxQuantity < 1) return;

    // هوية السطر: المنتج + المقاس، فنفس البرواز بمقاسين = سطرين
    const sizeId = product.sizeId || null;
    const lineKey = cartLineKey(productId, sizeId);

    setCartItems((prev) => {
      const existingProduct = prev.find(
        (item) =>
          (item.cartKey ||
            cartLineKey(item.id || item.productCode, item.sizeId)) ===
          lineKey
      );

      if (existingProduct) {
        return prev.map((item) =>
          (item.cartKey ||
            cartLineKey(item.id || item.productCode, item.sizeId)) ===
          lineKey
            ? {
                ...item,
                price: product.price ?? item.price,
                oldPrice: product.oldPrice ?? item.oldPrice,
                stock: product.stock ?? item.stock,
                quantity: Math.min(
                  item.quantity + quantity,
                  maxQuantity
                ),
              }
            : item
        );
      }

      return [
        ...prev,
        {
          ...product,
          id: productId,
          productCode: productId,
          type: product.type || "product",
          collectionId: product.collectionId || null,
          sizeId,
          sizeLabel: product.sizeLabel || null,
          cartKey: lineKey,
          quantity: Math.min(quantity, maxQuantity),
        },
      ];
    });

    removeCoupon();
  };

  // مطابقة سطر السلة: بالـ cartKey (منتج + مقاس) أو بكود المنتج للسطور القديمة
  const matchesLine = (item, lineId) =>
    item.cartKey === lineId ||
    (!item.sizeId && (item.id || item.productCode) === lineId);

  // REMOVE FROM CART
  const removeFromCart = (lineId) => {
    setCartItems((prev) =>
      prev.filter((item) => !matchesLine(item, lineId))
    );

    removeCoupon();
  };

  // UPDATE QUANTITY
  const updateQuantity = (lineId, quantity) => {
    const newQuantity = Number(quantity);

    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
      return;
    }

    setCartItems((prev) =>
      prev.map((item) => {
        if (!matchesLine(item, lineId)) return item;
        const stock = Number(item.stock);
        const capped =
          Number.isFinite(stock) && stock >= 1
            ? Math.min(newQuantity, Math.floor(stock))
            : newQuantity;
        return { ...item, quantity: capped };
      })
    );

    removeCoupon();
  };

  // CLEAR CART
  const clearCart = () => {
    setCartItems([]);
    removeCoupon();
  };

  // TOTAL QUANTITY
  const cartCount = cartItems.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );

  // SUBTOTAL
  const cartTotal = cartItems.reduce(
    (total, item) =>
      total +
      Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  // COUPON DISCOUNT
  const couponDiscount = Math.min(
    Number(appliedCoupon?.discountAmount || 0),
    cartTotal
  );

  // FINAL TOTAL
  const finalTotal = Math.max(
    0,
    cartTotal - couponDiscount
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        cartTotal,
        appliedCoupon,
        couponDiscount,
        finalTotal,
        applyCoupon,
        removeCoupon,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}