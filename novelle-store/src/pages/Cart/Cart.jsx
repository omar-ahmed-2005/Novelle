import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  TicketPercent,
  X,
  CheckCircle,
} from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";

import "./Cart.css";

import { API_BASE } from "../../config/api";

const API_URL = `${API_BASE}/api/coupons`;

function Cart() {
  const { language } = useLanguage();

  const {
    cartItems,
    cartCount,
    cartTotal,
    appliedCoupon,
    couponDiscount,
    finalTotal,
    applyCoupon,
    removeCoupon,
    removeFromCart,
    updateQuantity,
    clearCart,
  } = useCart();

  const isArabic = language === "AR";

  const [couponCode, setCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [couponError, setCouponError] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const formatPrice = (price) => {
    return `${Number(price || 0).toFixed(2)} ${
      isArabic ? "ج.م" : "EGP"
    }`;
  };

  // GET PRODUCT IDENTIFIER
  const getProductId = (item) => {
    return item.productCode || item.id;
  };

  // APPLY COUPON
  const handleApplyCoupon = async (e) => {
    e.preventDefault();

    const code = couponCode.trim().toUpperCase();

    if (!code) {
      setCouponError(true);
      setCouponMessage(
        isArabic
          ? "من فضلك أدخل كود الخصم."
          : "Please enter a coupon code."
      );
      return;
    }

    if (isApplying) return;

    setIsApplying(true);
    setCouponMessage("");
    setCouponError(false);

    try {
      const response = await fetch(`${API_URL}/validate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code,
          orderAmount: cartTotal,
          items: cartItems.map((item) => ({
            categoryPath: item.categoryPath || [item.category].filter(Boolean),
            total: Number(item.price || 0) * Number(item.quantity || 1),
          })),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            (isArabic
              ? "كود الخصم غير صالح."
              : "Invalid coupon code.")
        );
      }

      const success = applyCoupon({
        code,
        discountAmount: result.discountAmount,
      });

      if (!success) {
        throw new Error(
          isArabic
            ? "تعذر تطبيق كود الخصم."
            : "Unable to apply coupon."
        );
      }

      setCouponCode(code);
      setCouponError(false);

      setCouponMessage(
        result.coupon?.freeShipping
          ? (isArabic ? "اتطبق الكوبون: الشحن مجاني في الطلب ده!" : "Coupon applied: free shipping!")
          : isArabic
            ? "تم تطبيق كود الخصم بنجاح!"
            : "Coupon applied successfully!"
      );
    } catch (error) {
      removeCoupon();

      setCouponError(true);
      setCouponMessage(
        error.message ||
          (isArabic
            ? "حدث خطأ أثناء التحقق من الكوبون."
            : "Error validating coupon.")
      );
    } finally {
      setIsApplying(false);
    }
  };

  // REMOVE COUPON
  const handleRemoveCoupon = () => {
    removeCoupon();
    setCouponCode("");
    setCouponMessage("");
    setCouponError(false);
  };

  // EMPTY CART
  if (cartItems.length === 0) {
    return (
      <main className="cart-page">
        <div className="cart-header">
          <span>
            {isArabic
              ? "تجربة تسوق مميزة"
              : "A PREMIUM EXPERIENCE"}
          </span>

          <h1>
            {isArabic ? "سلة التسوق" : "Shopping Cart"}
          </h1>
        </div>

        <div className="cart-empty">
          <div className="cart-empty-icon">
            <ShoppingBag size={40} />
          </div>

          <h2>
            {isArabic
              ? "سلة التسوق فارغة"
              : "Your Cart Is Empty"}
          </h2>

          <p>
            {isArabic
              ? "لم تقم بإضافة أي منتجات إلى سلة التسوق حتى الآن."
              : "You haven't added any products to your cart yet."}
          </p>

          <Link to="/shop" className="cart-shop-button">
            {isArabic ? "ابدأ التسوق" : "START SHOPPING"}

            {isArabic ? (
              <ArrowLeft size={18} />
            ) : (
              <ArrowUpRight size={18} />
            )}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="cart-page">
      {/* CART HEADER */}
      <div className="cart-header">
        <span>
          {isArabic
            ? "تجربة تسوق مميزة"
            : "A PREMIUM EXPERIENCE"}
        </span>

        <h1>
          {isArabic ? "سلة التسوق" : "Shopping Cart"}
        </h1>

        <p>
          {isArabic
            ? `لديك ${cartCount} منتجات في سلة التسوق`
            : `You have ${cartCount} items in your cart`}
        </p>
      </div>

      {/* CART CONTENT */}
      <section className="cart-content">
        {/* CART ITEMS */}
        <div className="cart-items-section">
          <div className="cart-items-header">
            <h2>
              {isArabic ? "منتجاتك" : "Your Items"}
            </h2>

            <button
              type="button"
              className="cart-clear-button"
              onClick={clearCart}
            >
              {isArabic ? "إفراغ السلة" : "Clear Cart"}
            </button>
          </div>

          <div className="cart-items-list">
            {cartItems.map((item) => {
              const productId = getProductId(item);
              const lineKey = item.cartKey || productId;

              const originalPrice = Number(
                item.originalPrice ?? item.oldPrice ?? item.price
              );

              const currentPrice = Number(item.price || 0);

              const hasDiscount =
                originalPrice > currentPrice;

              return (
                <div
                  className="cart-item"
                  key={lineKey}
                >
                  <Link
                    to={item.type === "collection" ? "/collections" : `/products/${productId}`}
                    className="cart-item-image"
                  >
                    <img
                      src={item.image}
                      alt={
                        isArabic
                          ? item.nameAr || item.name
                          : item.name
                      }
                    />
                  </Link>

                  <div className="cart-item-info">
                    <span
                      className="cart-item-code"
                      dir="ltr"
                    >
                      {item.type === "collection"
                        ? isArabic
                          ? "مجموعة"
                          : "Collection"
                        : productId}
                    </span>

                    <Link
                      to={item.type === "collection" ? "/collections" : `/products/${productId}`}
                      className="cart-item-name"
                    >
                      {isArabic
                        ? item.nameAr || item.name
                        : item.name}
                    </Link>

                    {item.sizeLabel && (
                      <span className="cart-item-size">
                        {isArabic ? "المقاس:" : "Size:"}{" "}
                        {item.sizeLabel}
                      </span>
                    )}

                    <span className="cart-item-price">
                      {formatPrice(currentPrice)}
                    </span>

                    {hasDiscount && (
                      <span className="cart-item-old-price">
                        <del>
                          {formatPrice(originalPrice)}
                        </del>

                        {item.discount > 0 && (
                          <small>
                            {item.discount}% OFF
                          </small>
                        )}
                      </span>
                    )}

                    <div className="cart-item-quantity">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            lineKey,
                            item.quantity - 1
                          )
                        }
                        disabled={item.quantity === 1}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={14} />
                      </button>

                      <span>{item.quantity}</span>

                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(
                            lineKey,
                            item.quantity + 1
                          )
                        }
                        disabled={
                          Number.isFinite(Number(item.stock)) &&
                          item.quantity >= Math.floor(Number(item.stock))
                        }
                        aria-label="Increase quantity"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="cart-item-actions">
                    <strong className="cart-item-total">
                      {formatPrice(
                        currentPrice * item.quantity
                      )}
                    </strong>

                    <button
                      type="button"
                      className="cart-remove-button"
                      onClick={() =>
                        removeFromCart(lineKey)
                      }
                      aria-label="Remove product"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <Link
            to="/shop"
            className="cart-continue-shopping"
          >
            {isArabic ? (
              <ArrowRight size={17} />
            ) : (
              <ArrowLeft size={17} />
            )}

            {isArabic
              ? "متابعة التسوق"
              : "Continue Shopping"}
          </Link>
        </div>

        {/* ORDER SUMMARY */}
        <aside className="cart-summary">
          <h2>
            {isArabic ? "ملخص الطلب" : "Order Summary"}
          </h2>

          <div className="cart-summary-row">
            <span>
              {isArabic ? "عدد المنتجات" : "Items"}
            </span>

            <span>{cartCount}</span>
          </div>

          <div className="cart-summary-row">
            <span>
              {isArabic ? "الإجمالي الفرعي" : "Subtotal"}
            </span>

            <span>{formatPrice(cartTotal)}</span>
          </div>

          {/* COUPON SECTION */}
          <div className="cart-coupon-section">
            <h3>
              <TicketPercent size={19} />

              {isArabic
                ? "كود الخصم"
                : "Discount Code"}
            </h3>

            {appliedCoupon ? (
              <div className="cart-coupon-applied">
                <div>
                  <CheckCircle size={18} />

                  <div>
                    <strong dir="ltr">
                      {appliedCoupon.code}
                    </strong>

                    <small>
                      {isArabic
                        ? "تم تطبيق الكوبون"
                        : "Coupon applied"}
                    </small>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  aria-label="Remove coupon"
                >
                  <X size={17} />
                </button>
              </div>
            ) : (
              <form
                className="cart-coupon-form"
                onSubmit={handleApplyCoupon}
              >
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) =>
                    setCouponCode(e.target.value.toUpperCase())
                  }
                  placeholder={
                    isArabic
                      ? "أدخل كود الخصم"
                      : "Enter coupon code"
                  }
                  dir="ltr"
                  disabled={isApplying}
                />

                <button
                  type="submit"
                  disabled={isApplying}
                >
                  {isApplying
                    ? "..."
                    : isArabic
                      ? "تطبيق"
                      : "Apply"}
                </button>
              </form>
            )}

            {couponMessage && (
              <p
                className={`cart-coupon-message ${
                  couponError ? "error" : "success"
                }`}
              >
                {couponMessage}
              </p>
            )}
          </div>

          <div className="cart-summary-row">
            <span>
              {isArabic ? "الشحن" : "Shipping"}
            </span>

            <span>
              {isArabic ? "يحدد لاحقًا" : "Calculated Later"}
            </span>
          </div>

          {appliedCoupon && (
            <div className="cart-summary-row cart-discount-row">
              <span>
                {isArabic ? "خصم الكوبون" : "Coupon Discount"}
              </span>

              <strong>
                - {formatPrice(couponDiscount)}
              </strong>
            </div>
          )}

          <div className="cart-summary-divider" />

          <div className="cart-summary-total">
            <span>
              {isArabic ? "الإجمالي" : "Total"}
            </span>

            <strong>{formatPrice(finalTotal)}</strong>
          </div>

          <Link
            to="/checkout"
            className="cart-checkout-button"
          >
            {isArabic
              ? "إتمام الطلب"
              : "PROCEED TO CHECKOUT"}

            {isArabic ? (
              <ArrowLeft size={18} />
            ) : (
              <ArrowUpRight size={18} />
            )}
          </Link>

          <p className="cart-summary-note">
            {isArabic
              ? "سيتم حساب تكلفة الشحن عند إتمام الطلب."
              : "Shipping costs will be calculated at checkout."}
          </p>
        </aside>
      </section>
    </main>
  );
}

export default Cart;