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
import { getSizes } from "../../utils/productSizes";
import "./ProductDetails.css";

import { API_BASE } from "../../config/api";
import ProductExtras from "../../components/ProductExtras";
import { isFavorite, toggleFavorite } from "../../utils/favorites";
import { Heart } from "lucide-react";

const API_URL = `${API_BASE}/api/products`;

function ProductDetails() {
  const { id } = useParams();
  const { language } = useLanguage();
  const { addToCart } = useCart();

  const isArabic = language === "AR";

  const [product, setProduct] = useState(null);
  const [selectedSizeId, setSelectedSizeId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fav, setFav] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  useEffect(() => { setSelectedImage(0); }, [id]);
  useEffect(() => { if (product?.productCode) setFav(isFavorite(product.productCode)); }, [product?.productCode]);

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

        setProduct({
          ...productData,
          id: productData.productCode,
        });

        // اختيار أول مقاس متاح تلقائيًا (أو أول مقاس لو الكل خلص)
        const sizes = getSizes(productData);
        const firstAvailable =
          sizes.find((size) => Number(size.stock) >= 1) || sizes[0];

        setSelectedSizeId(firstAvailable ? firstAvailable.id : null);
        setQuantity(1);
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

  // المقاسات: كل مقاس بسعره ومخزونه، والخصم بيطبق على سعر المقاس
  const sizes = getSizes(product);
  const selectedSize =
    sizes.find((size) => size.id === selectedSizeId) || null;

  const originalPrice = Number(
    selectedSize ? selectedSize.price : product.price || 0
  );
  const currentPrice =
    originalPrice - (originalPrice * discount) / 100;
  const oldPrice = discount > 0 ? originalPrice : null;

  // STOCK (مخزون المقاس المختار لو فيه مقاسات)
  const stock = Number(
    selectedSize ? selectedSize.stock ?? 0 : product.stock ?? 0
  );
  const outOfStock = !Number.isFinite(stock) || stock < 1;
  const maxQuantity = outOfStock ? 1 : Math.floor(stock);

  const handleSelectSize = (size) => {
    setSelectedSizeId(size.id);
    setQuantity(1);
  };

  // QUANTITY
  const increaseQuantity = () => {
    setQuantity((prev) => Math.min(prev + 1, maxQuantity));
  };

  const decreaseQuantity = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  // ADD TO CART
  const handleAddToCart = () => {
    if (sizes.length > 0 && !selectedSize) {
      alert(
        isArabic
          ? "اختار المقاس الأول."
          : "Please choose a size first."
      );
      return;
    }

    addToCart(
      {
        ...product,
        price: currentPrice,
        oldPrice,
        stock,
        sizeId: selectedSize ? selectedSize.id : null,
        sizeLabel: selectedSize ? selectedSize.label : null,
      },
      quantity
    );

    alert(
      isArabic
        ? `تمت إضافة ${name}${selectedSize ? ` مقاس ${selectedSize.label}` : ""} إلى سلة التسوق بنجاح.`
        : `${name}${selectedSize ? ` (${selectedSize.label})` : ""} has been added to your cart successfully.`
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

          {(() => {
            const gallery = Array.isArray(product.images) && product.images.length
              ? product.images
              : product.image ? [product.image] : [];
            const current = gallery[Math.min(selectedImage, gallery.length - 1)];
            return current ? (
              <>
                <img src={current} alt={name} />
                {gallery.length > 1 && (
                  <div className="product-thumbnails">
                    {gallery.map((img, index) => (
                      <button key={index} type="button"
                        className={index === selectedImage ? "thumb active" : "thumb"}
                        onClick={() => setSelectedImage(index)}
                        aria-label={`صورة ${index + 1}`}>
                        <img src={img} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="product-image-placeholder">{name}</div>
            );
          })()}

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
              {Number(currentPrice).toLocaleString("en-EG")}{" "}
              {isArabic ? "ج.م" : "EGP"}
            </span>

            {oldPrice && (
              <span className="details-old-price">
                {Number(oldPrice).toLocaleString("en-EG")}{" "}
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

          {/* SIZES */}

          {sizes.length > 0 && (
            <div className="product-sizes-section">
              <span className="product-sizes-label">
                {isArabic ? "المقاس" : "Size"}
                {selectedSize && (
                  <strong> — {selectedSize.label}</strong>
                )}
              </span>

              <div className="product-size-options">
                {sizes.map((size) => {
                  const sizeStock = Number(size.stock ?? 0);
                  const sizeOut = !Number.isFinite(sizeStock) || sizeStock < 1;
                  const sizePrice =
                    Number(size.price || 0) -
                    (Number(size.price || 0) * discount) / 100;

                  return (
                    <button
                      key={size.id}
                      type="button"
                      className={`product-size-option${
                        selectedSize?.id === size.id ? " selected" : ""
                      }${sizeOut ? " out-of-stock" : ""}`}
                      onClick={() => handleSelectSize(size)}
                      disabled={sizeOut}
                      aria-pressed={selectedSize?.id === size.id}
                    >
                      <span className="product-size-name">
                        {size.label}
                      </span>
                      <span className="product-size-price">
                        {sizeOut
                          ? isArabic
                            ? "خلص"
                            : "Out of stock"
                          : `${sizePrice.toLocaleString("en-EG")} ${isArabic ? "ج.م" : "EGP"}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* AVAILABILITY */}

          <div className="product-availability">
            <Check size={17} />

            <span>
              {outOfStock
                ? isArabic
                  ? selectedSize
                    ? `مقاس ${selectedSize.label} خلص من المخزون`
                    : "خلص من المخزون"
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

          <button type="button" onClick={() => setFav(toggleFavorite(product.productCode))}
            style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center", width: "100%", padding: 12, borderRadius: 10, border: "1px solid #c9c2b8", background: "transparent", cursor: "pointer", color: fav ? "#8b2635" : "inherit", fontWeight: 700 }}>
            <Heart size={18} fill={fav ? "#8b2635" : "none"} />
            {fav ? (isArabic ? "في المفضلة" : "In favorites") : (isArabic ? "ضيف للمفضلة" : "Add to favorites")}
          </button>

          {/* TOTAL PRICE */}

          <div className="product-total-price">
            <span>
              {isArabic ? "الإجمالي" : "Total"}
            </span>

            <strong>
              {(currentPrice * quantity).toLocaleString("en-EG")}{" "}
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

      <ProductExtras product={product} isArabic={isArabic} />
    </main>
  );
}

export default ProductDetails;