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
import "./NewArrivals.css";

function NewArrivals() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const { products, loading, error } = useProducts();

  // الاختيار: isNew لو موجود في الـ API.
  // الـ API الحالي مش بيحط الفلاج ده عند إضافة منتج من الأدمن،
  // فالبديل: الأحدث حسب createdAt، ولو مش موجود حسب رقم كود المنتج.
  const productTime = (product) => {
    const value = product.createdAt;
    if (value?._seconds) return value._seconds * 1000;
    const time = new Date(value || 0).getTime();
    if (time) return time;
    const codeNumber = Number(
      String(product.productCode || "").replace(/\D/g, "")
    );
    return Number.isFinite(codeNumber) ? codeNumber : 0;
  };

  const flagged = products.filter((product) => product.isNew);

  const newProducts = (
    flagged.length
      ? flagged
      : [...products].sort((a, b) => productTime(b) - productTime(a))
  ).slice(0, 4);

  return (
    <section className="new-arrivals-section">
      <div className="new-arrivals-container">

        {/* HEADING */}

        <div className="new-arrivals-heading">
          <div>
            <span className="new-arrivals-subtitle">
              {isArabic ? "وصل حديثًا إلى NOVELLE" : "JUST LANDED"}
            </span>

            <h2>
              {isArabic ? "أحدث الإضافات" : "New Arrivals"}
            </h2>

            <p>
              {isArabic
                ? "اكتشف أحدث القطع المختارة بعناية من مجموعتنا."
                : "Explore the latest carefully selected pieces from our collection."}
            </p>
          </div>

          <Link to="/shop" className="new-arrivals-view-all">
            {isArabic ? "عرض كل المنتجات" : "VIEW ALL"}

            {isArabic ? (
              <ArrowUpLeft size={18} />
            ) : (
              <ArrowUpRight size={18} />
            )}
          </Link>
        </div>

        {/* PRODUCTS */}

        <div className="new-arrivals-grid">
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
          ) : newProducts.length === 0 ? (
            <p style={{ color: "var(--secondary-text)" }}>
              {isArabic ? "لسه مفيش منتجات معروضة." : "No products yet."}
            </p>
          ) : (
            newProducts.map((product) => (
            <Link
              to={`/products/${product.productCode}`}
              className="new-arrival-card"
              key={product.productCode}
            >
              <div className="new-arrival-image">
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

                <span className="new-arrival-badge">
                  NEW
                </span>

                <span className="new-arrival-arrow">
                  {isArabic ? (
                    <ArrowUpLeft size={18} />
                  ) : (
                    <ArrowUpRight size={18} />
                  )}
                </span>
              </div>

              <div className="new-arrival-info">
                <h3>{productName(product, isArabic)}</h3>

                <span className="new-arrival-price">
                  {isProductOutOfStock(product)
                    ? isArabic
                      ? "خلص من المخزون"
                      : "Out of stock"
                    : `${sizePricesVary(product) ? (isArabic ? "يبدأ من " : "From ") : ""}${formatPrice(product.price)} ${isArabic ? "ج.م" : "EGP"}`}
                </span>
              </div>
            </Link>
            ))
          )}
        </div>

        {/* FOOTER */}

        <div className="new-arrivals-footer">
          <span>NOVELLE — NEW SEASON</span>
          <span>DISCOVER SOMETHING NEW</span>
        </div>

      </div>
    </section>
  );
}

export default NewArrivals;