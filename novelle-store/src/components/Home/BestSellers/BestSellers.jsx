import { Link } from "react-router-dom";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import products from "../../../data/products";
import "./BestSellers.css";

function BestSellers() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  // Get best-selling products only
  const bestSellers = products
    .filter((product) => product.isBestSeller)
    .slice(0, 4);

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
          {bestSellers.map((product, index) => {
            const discount =
              product.oldPrice && product.oldPrice > product.price
                ? Math.round(
                    ((product.oldPrice - product.price) /
                      product.oldPrice) *
                      100
                  )
                : 0;

            return (
              <Link
                to={`/products/${product.id}`}
                className="curved-product"
                key={product.id}
              >
                <div className="curved-product-image">

                  <img
                    src={product.image}
                    alt={isArabic ? product.nameAr : product.name}
                    loading="lazy"
                  />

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

                  <h3>
                    {isArabic ? product.nameAr : product.name}
                  </h3>

                  <div className="product-pricing">

                    <span className="product-current-price">
                      {product.price} {isArabic ? "ج.م" : "EGP"}
                    </span>

                    {product.oldPrice && (
                      <span className="product-old-price">
                        {product.oldPrice} {isArabic ? "ج.م" : "EGP"}
                      </span>
                    )}

                  </div>

                </div>
              </Link>
            );
          })}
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