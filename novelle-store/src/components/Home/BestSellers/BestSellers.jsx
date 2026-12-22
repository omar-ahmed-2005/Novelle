import { Link } from "react-router-dom";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import {
  useProducts,
  productName,
  formatPrice,
} from "../../../hooks/useProducts";
import {
  sizePricesVary,
  isProductOutOfStock,
} from "../../../utils/productSizes";
import "./BestSellers.css";

function BestSellers() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const { products, loading, error } = useProducts();

  // الاختيار: isBestSeller لو موجود في الـ API.
  // الـ API الحالي مش بيحط الفلاج ده عند إضافة منتج من الأدمن،
  // فالبديل: أعلى خصومات (القسم عنوانه "عروض")، وبعدين أول 4 منتجات.
  const flagged = products.filter((product) => product.isBestSeller);
  const discounted = products
    .filter((product) => product.discount > 0)
    .sort((a, b) => b.discount - a.discount);

  const bestSellers = (
    flagged.length ? flagged : discounted.length ? discounted : products
  ).slice(0, 4);

  return (
    <section className="best-sellers-section">
      <div className="best-sellers-container">

        {/* SECTION HEADING */}

        <div className="best-sellers-heading">
          <div>
            <span className="best-sellers-subtitle">
              {isArabic ? "مختارات NOVELLE" : "THE NOVELLE COLLECTION"}
            </span>

            <h2>
              {isArabic ? "عروض تستحق الاقتناء" : "Special Offers"}
            </h2>

            <p>
              {isArabic
                ? "اكتشف عروضنا المميزة واستمتع بمنتجاتك المفضلة."
                : "Discover our special offers and enjoy your favorite pieces."}
            </p>
          </div>

          <Link to="/shop" className="view-all-products">
            {isArabic ? "اكتشف كل المنتجات" : "VIEW ALL"}

            {isArabic ? (
              <ArrowUpLeft size={18} />
            ) : (
              <ArrowUpRight size={18} />
            )}
          </Link>
        </div>

        {/* PRODUCTS */}

        <div className="curved-products">
          {loading ? (
            <p style={{ color: "var(--secondary-text)" }}>
              {isArabic ? "جاري تحميل المنتجات..." : "Loading products..."}
            </p>
          ) : error ? (
            <p style={{ color: "var(--secondary-text)" }}>
              {isArabic
                ? "مش قادرين نحمّل المنتجات دلوقتي، جرّب تاني كمان شوية."
                : "Products could not be loaded right now. Please try again later."}
            </p>
          ) : bestSellers.length === 0 ? (
            <p style={{ color: "var(--secondary-text)" }}>
              {isArabic ? "لسه مفيش منتجات معروضة." : "No products yet."}
            </p>
          ) : (
            bestSellers.map((product, index) => {
            const discount = product.discount || 0;

            return (
              <Link
                to={`/products/${product.productCode}`}
                className="curved-product"
                key={product.productCode}
              >
                <div className="curved-product-image">

                  {product.image ? (
                    <img
                      src={product.image}
                      alt={productName(product, isArabic)}
                      loading="lazy"
                    />
                  ) : (
                    <div
                      style={{
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "20px",
                        textAlign: "center",
                        color: "var(--secondary-text)",
                      }}
                    >
                      {productName(product, isArabic)}
                    </div>
                  )}

                  {/* DISCOUNT BADGE */}

                  {discount > 0 && (
                    <span className="product-discount">
                      -{discount}%
                    </span>
                  )}

                  {/* PRODUCT NUMBER */}

                  <span className="curved-product-number">
                    0{index + 1}
                  </span>

                  {/* ARROW */}

                  <span className="curved-product-arrow">
                    {isArabic ? (
                      <ArrowUpLeft size={18} />
                    ) : (
                      <ArrowUpRight size={18} />
                    )}
                  </span>

                </div>

                {/* PRODUCT INFO */}

                <div className="curved-product-info">

                  <h3>{productName(product, isArabic)}</h3>

                  <div className="product-pricing">

                    <span className="product-current-price">
                      {isProductOutOfStock(product)
                        ? isArabic
                          ? "خلص من المخزون"
                          : "Out of stock"
                        : `${sizePricesVary(product) ? (isArabic ? "يبدأ من " : "From ") : ""}${formatPrice(product.price)} ${isArabic ? "ج.م" : "EGP"}`}
                    </span>

                    {product.oldPrice && (
                      <span className="product-old-price">
                        {formatPrice(product.oldPrice)} {isArabic ? "ج.م" : "EGP"}
                      </span>
                    )}

                  </div>

                </div>
              </Link>
            );
            })
          )}
        </div>

        {/* SECTION FOOTER */}

        <div className="curved-products-footer">
          <span>NOVELLE — THE ART OF LIVING</span>
          <span>
            01 — {String(bestSellers.length).padStart(2, "0")}
          </span>
        </div>

      </div>
    </section>
  );
}

export default BestSellers;