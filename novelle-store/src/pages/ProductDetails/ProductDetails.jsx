import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ShoppingBag,
  Minus,
  Plus,
  ArrowRight,
  ArrowLeft,
  Check,
  RefreshCw,
} from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";
import "./ProductDetails.css";

import { API_BASE } from "../../config/api";

const API_URL = `${API_BASE}/api/products`;

function ProductDetails() {
  const { id } = useParams();
  const { language } = useLanguage();
  const { addToCart } = useCart();

  const isArabic = language === "AR";

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // SCROLL TO TOP
  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [id]);

  // FETCH PRODUCT FROM API
  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError("");
        setProduct(null);

        const response = await fetch(
          `${API_URL}/${encodeURIComponent(id)}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Product not found.");
        }

        const productData = data.product;

        if (!productData || productData.active === false) {
          throw new Error("Product not found.");
        }

        const originalPrice = Number(productData.price || 0);
        const discount = Number(productData.discount || 0);

        const discountedPrice =
          originalPrice - (originalPrice * discount) / 100;

        setProduct({
          ...productData,
          id: productData.productCode,
          price: discountedPrice,
          oldPrice: discount > 0 ? originalPrice : null,
        });
      } catch (err) {
        console.error("Product Details Error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchProduct();
    }
  }, [id]);

  // LOADING
  if (loading) {
    return (
      <div className="product-not-found">
        <RefreshCw size={30} />

        <p>
          {isArabic ? "جاري تحميل المنتج..." : "Loading product..."}
        </p>
      </div>
    );
  }

  // PRODUCT NOT FOUND
  if (!product) {
    return (
      <div className="product-not-found">
        <h2>
          {isArabic ? "المنتج غير موجود" : "Product Not Found"}
        </h2>

        {error && <p>{error}</p>}

        <Link to="/shop">
          {isArabic ? "العودة إلى المتجر" : "Back to Shop"}
        </Link>
      </div>
    );
  }

  // PRODUCT INFORMATION
  const name = isArabic
    ? product.nameAr || product.name
    : product.name;

  const description = isArabic
    ? product.descriptionAr || product.description
    : product.description;

  const discount = Number(product.discount || 0);

  // STOCK
  const stock = Number(product.stock ?? 0);
  const outOfStock = !Number.isFinite(stock) || stock < 1;
  const maxQuantity = outOfStock ? 1 : Math.floor(stock);

  // QUANTITY
  const increaseQuantity = () => {
    setQuantity((prev) => Math.min(prev + 1, maxQuantity));
  };

  const decreaseQuantity = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  // ADD TO CART
  const handleAddToCart = () => {
    addToCart(product, quantity);

    alert(
      isArabic
        ? `تمت إضافة ${name} إلى سلة التسوق بنجاح.`
        : `${name} has been added to your cart successfully.`
    );
  };

  return (
    <main className="product-details-page">

      {/* BREADCRUMB */}

      <div className="product-breadcrumb">
        <Link to="/">
          {isArabic ? "الرئيسية" : "Home"}
        </Link>

        <span>/</span>

        <Link to="/shop">
          {isArabic ? "المتجر" : "Shop"}
        </Link>

        <span>/</span>

        <span>{name}</span>
      </div>

      {/* PRODUCT DETAILS */}

      <section className="product-details-container">

        {/* PRODUCT IMAGE */}

        <div className="product-details-image">

          {product.image ? (
            <img
              src={product.image}
              alt={name}
            />
          ) : (
            <div className="product-image-placeholder">
              {name}
            </div>
          )}

          {discount > 0 && (
            <span className="details-discount">
              -{discount}%
            </span>
          )}

          {product.isNew && (
            <span className="details-new">
              NEW
            </span>
          )}

        </div>

        {/* PRODUCT INFORMATION */}

        <div className="product-details-info">

          <span className="product-details-category">
            {product.category}
          </span>

          <h1>{name}</h1>

          {/* PRODUCT CODE */}

          <div className="product-details-code">
            <span>
              {isArabic ? "كود المنتج" : "Product ID"}
            </span>

            <strong dir="ltr">
              {product.productCode}
            </strong>
          </div>

          {/* PRICE */}

          <div className="details-pricing">

            <span className="details-current-price">
              {Number(product.price).toLocaleString("en-EG")}{" "}
              {isArabic ? "ج.م" : "EGP"}
            </span>

            {product.oldPrice && (
              <span className="details-old-price">
                {Number(product.oldPrice).toLocaleString("en-EG")}{" "}
                {isArabic ? "ج.م" : "EGP"}
              </span>
            )}

          </div>

          {/* DESCRIPTION */}

          <p className="product-details-description">
            {description ||
              (isArabic
                ? "لا يوجد وصف متاح لهذا المنتج."
                : "No description available for this product.")}
          </p>

          <div className="details-divider" />

          {/* AVAILABILITY */}

          <div className="product-availability">
            <Check size={17} />

            <span>
              {outOfStock
                ? isArabic
                  ? "خلص من المخزون"
                  : "Out of stock"
                : stock <= 5
                  ? isArabic
                    ? `متاح للطلب — فاضل ${Math.floor(stock)} بس`
                    : `Available — only ${Math.floor(stock)} left`
                  : isArabic
                    ? "متاح للطلب"
                    : "Available"}
            </span>
          </div>

          {/* QUANTITY */}

          <div className="product-quantity-section">

            <span>
              {isArabic ? "الكمية" : "Quantity"}
            </span>

            <div className="quantity-controls">

              <button
                type="button"
                onClick={decreaseQuantity}
                disabled={quantity === 1}
                aria-label="Decrease quantity"
              >
                <Minus size={15} />
              </button>

              <span>{quantity}</span>

              <button
                type="button"
                onClick={increaseQuantity}
                disabled={outOfStock || quantity >= maxQuantity}
                aria-label="Increase quantity"
              >
                <Plus size={15} />
              </button>

            </div>

          </div>

          {/* ADD TO CART */}

          <button
            className="add-to-cart-button"
            onClick={handleAddToCart}
            disabled={outOfStock}
          >
            <ShoppingBag size={19} />

            <span>
              {outOfStock
                ? isArabic
                  ? "خلص من المخزون"
                  : "OUT OF STOCK"
                : isArabic
                  ? "أضف إلى السلة"
                  : "ADD TO CART"}
            </span>
          </button>

          {/* TOTAL PRICE */}

          <div className="product-total-price">
            <span>
              {isArabic ? "الإجمالي" : "Total"}
            </span>

            <strong>
              {(product.price * quantity).toLocaleString("en-EG")}{" "}
              {isArabic ? "ج.م" : "EGP"}
            </strong>
          </div>

          {/* BACK TO SHOP */}

          <Link to="/shop" className="back-to-shop">
            {isArabic ? (
              <ArrowRight size={17} />
            ) : (
              <ArrowLeft size={17} />
            )}

            {isArabic ? "متابعة التسوق" : "Continue Shopping"}
          </Link>

        </div>

      </section>

    </main>
  );
}

export default ProductDetails;