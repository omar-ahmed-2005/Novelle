import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

const CartContext = createContext();

export function CartProvider({ children }) {
  // LOAD CART FROM LOCAL STORAGE
  const [cartItems, setCartItems] = useState(() => {
    try {
      const savedCart = localStorage.getItem("novelle-cart");
      return savedCart ? JSON.parse(savedCart) : [];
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

    setCartItems((prev) => {
      const existingProduct = prev.find(
        (item) => (item.id || item.productCode) === productId
      );

      if (existingProduct) {
        return prev.map((item) =>
          (item.id || item.productCode) === productId
            ? {
                ...item,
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
          quantity: Math.min(quantity, maxQuantity),
        },
      ];
    });

    removeCoupon();
  };

  // REMOVE FROM CART
  const removeFromCart = (productId) => {
    setCartItems((prev) =>
      prev.filter(
        (item) => (item.id || item.productCode) !== productId
      )
    );

    removeCoupon();
  };

  // UPDATE QUANTITY
  const updateQuantity = (productId, quantity) => {
    const newQuantity = Number(quantity);

    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
      return;
    }

    setCartItems((prev) =>
      prev.map((item) => {
        if ((item.id || item.productCode) !== productId) return item;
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