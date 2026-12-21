import { Link } from "react-router-dom";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import products from "../../../data/products";
import "./NewArrivals.css";

function NewArrivals() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  // Get new products only
  const newProducts = products
    .filter((product) => product.isNew)
    .slice(0, 4);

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
          {newProducts.map((product) => (
            <Link
              to={`/products/${product.id}`}
              className="new-arrival-card"
              key={product.id}
            >
              <div className="new-arrival-image">
                <img
                  src={product.image}
                  alt={isArabic ? product.nameAr : product.name}
                  loading="lazy"
                />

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
                <h3>
                  {isArabic ? product.nameAr : product.name}
                </h3>

                <span className="new-arrival-price">
                  {product.price} {isArabic ? "ج.م" : "EGP"}
                </span>
              </div>
            </Link>
          ))}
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