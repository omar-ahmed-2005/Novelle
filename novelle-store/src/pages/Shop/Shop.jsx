import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowUpLeft,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import "./Shop.css";

const API_URL = "http://localhost:5000/api/products";

const categories = [
  { id: "all", en: "All Products", ar: "كل المنتجات" },
  { id: "frames", en: "Frames", ar: "براويز" },
  { id: "medallions", en: "Medallions", ar: "ميداليات" },
  { id: "mugs", en: "Mugs", ar: "مجّات" },
  { id: "accessories", en: "Accessories", ar: "إكسسوارات" },
  { id: "gifts", en: "Gifts", ar: "هدايا" },
];

function Shop() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("featured");

  // FETCH PRODUCTS FROM FIRESTORE API
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to load products."
          );
        }

        const formattedProducts = (data.products || []).map(
          (product) => {
            const discount = Number(product.discount || 0);
            const originalPrice = Number(product.price || 0);

            const discountedPrice =
              originalPrice - (originalPrice * discount) / 100;

            return {
              ...product,

              // Use Product Code as product ID
              id: product.productCode,

              // Normalize category
              category: (product.category || "").toLowerCase(),

              // Discount calculations
              price: discountedPrice,
              oldPrice: discount > 0 ? originalPrice : null,

              // Default values
              isNew: product.isNew || false,
              isBestSeller: product.isBestSeller || false,
            };
          }
        );

        setProducts(formattedProducts);
      } catch (err) {
        console.error("Shop Products Error:", err);
        setError(
          isArabic
            ? "حدث خطأ أثناء تحميل المنتجات. حاول مرة أخرى."
            : "Failed to load products. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [isArabic]);

  // NORMALIZE SEARCH
  const normalizedSearch = searchTerm
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  // FILTER PRODUCTS
  let filteredProducts = products.filter((product) => {
    const search = searchTerm.trim().toLowerCase();

    const normalizedProductCode = (product.productCode || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");

    const matchesCode =
      normalizedSearch !== "" &&
      normalizedProductCode.includes(normalizedSearch);

    const matchesName =
      (product.name || "").toLowerCase().includes(search) ||
      (product.nameAr || "").includes(search);

    const matchesCategoryName =
      (product.category || "").toLowerCase().includes(search);

    const matchesCategory =
      selectedCategory === "all" ||
      product.category === selectedCategory;

    if (matchesCode) {
      return true;
    }

    return (
      matchesCategory &&
      (
        matchesName ||
        matchesCategoryName ||
        search === ""
      )
    );
  });

  // SORT PRODUCTS
  if (sortBy === "price-low") {
    filteredProducts.sort((a, b) => a.price - b.price);
  } else if (sortBy === "price-high") {
    filteredProducts.sort((a, b) => b.price - a.price);
  } else if (sortBy === "newest") {
    filteredProducts.sort(
      (a, b) => Number(b.isNew) - Number(a.isNew)
    );
  } else if (sortBy === "featured") {
    filteredProducts.sort(
      (a, b) =>
        Number(b.isBestSeller) - Number(a.isBestSeller)
    );
  }

  return (
    <main className="shop-page">

      {/* SHOP HEADER */}

      <section className="shop-hero">
        <div className="shop-hero-content">

          <span className="shop-subtitle">
            {isArabic ? "اكتشف عالم NOVELLE" : "DISCOVER NOVELLE"}
          </span>

          <h1>
            {isArabic ? "متجرنا" : "Our Collection"}
          </h1>

          <p>
            {isArabic
              ? "اكتشف مجموعة مختارة من المنتجات المصممة لتضيف لمسة من الأناقة إلى يومك."
              : "Explore our carefully selected collection, designed to bring elegance to your everyday life."}
          </p>

        </div>
      </section>

      {/* SHOP CONTENT */}

      <section className="shop-content">

        {/* CATEGORY FILTERS */}

        <div className="shop-categories">
          {categories.map((category) => (
            <button
              key={category.id}
              className={
                selectedCategory === category.id ? "active" : ""
              }
              onClick={() => setSelectedCategory(category.id)}
            >
              {isArabic ? category.ar : category.en}
            </button>
          ))}
        </div>

        {/* TOOLBAR */}

        <div className="shop-toolbar">

          <div className="shop-results">
            <SlidersHorizontal size={18} />

            <span>
              {isArabic
                ? `${filteredProducts.length} منتجات`
                : `${filteredProducts.length} Products`}
            </span>
          </div>

          <div className="shop-controls">

            {/* SEARCH */}

            <div className="shop-search">
              <Search size={17} />

              <input
                type="text"
                placeholder={
                  isArabic
                    ? "ابحث بالاسم أو كود المنتج..."
                    : "Search by name or Product ID..."
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* SORT */}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="featured">
                {isArabic ? "المنتجات المميزة" : "Featured"}
              </option>

              <option value="price-low">
                {isArabic
                  ? "السعر: من الأقل للأعلى"
                  : "Price: Low to High"}
              </option>

              <option value="price-high">
                {isArabic
                  ? "السعر: من الأعلى للأقل"
                  : "Price: High to Low"}
              </option>

              <option value="newest">
                {isArabic ? "الأحدث أولاً" : "Newest"}
              </option>
            </select>

          </div>
        </div>

        {/* LOADING */}

        {loading ? (

          <div className="shop-empty-state">
            <RefreshCw size={30} />
            <p>
              {isArabic ? "جاري تحميل المنتجات..." : "Loading products..."}
            </p>
          </div>

        ) : error ? (

          /* ERROR */

          <div className="shop-empty-state">
            <p>{error}</p>

            <button onClick={() => window.location.reload()}>
              {isArabic ? "إعادة المحاولة" : "Try Again"}
            </button>
          </div>

        ) : filteredProducts.length > 0 ? (

          /* PRODUCTS GRID */

          <div className="shop-products-grid">

            {filteredProducts.map((product) => {

              const discount = Number(product.discount || 0);

              return (
                <Link
                  to={`/products/${product.productCode}`}
                  className="shop-product-card"
                  key={product.productCode}
                >

                  <div className="shop-product-image">

                    {product.image ? (
                      <img
                        src={product.image}
                        alt={
                          isArabic
                            ? product.nameAr
                            : product.name
                        }
                        loading="lazy"
                      />
                    ) : (
                      <div className="shop-product-placeholder">
                        {isArabic
                          ? product.nameAr
                          : product.name}
                      </div>
                    )}

                    {discount > 0 && (
                      <span className="shop-product-discount">
                        -{discount}%
                      </span>
                    )}

                    {product.isNew && (
                      <span className="shop-product-new">
                        NEW
                      </span>
                    )}

                    <span className="shop-product-arrow">
                      {isArabic ? (
                        <ArrowUpLeft size={18} />
                      ) : (
                        <ArrowUpRight size={18} />
                      )}
                    </span>

                  </div>

                  <div className="shop-product-info">

                    <h3>
                      {isArabic
                        ? product.nameAr
                        : product.name}
                    </h3>

                    {/* PRODUCT ID */}

                    <span
                      className="shop-product-code"
                      dir="ltr"
                    >
                      {product.productCode}
                    </span>

                    {/* PRICE */}

                    <div className="shop-product-pricing">

                      <span className="shop-product-current-price">
                        {product.price.toLocaleString("en-EG")}{" "}
                        {isArabic ? "ج.م" : "EGP"}
                      </span>

                      {product.oldPrice && (
                        <span className="shop-product-old-price">
                          {product.oldPrice.toLocaleString("en-EG")}{" "}
                          {isArabic ? "ج.م" : "EGP"}
                        </span>
                      )}

                    </div>

                  </div>

                </Link>
              );
            })}

          </div>

        ) : (

          /* EMPTY STATE */

          <div className="shop-empty-state">

            <Search size={35} />

            <h2>
              {isArabic
                ? "لم يتم العثور على منتجات"
                : "No Products Found"}
            </h2>

            <p>
              {isArabic
                ? "جرب البحث بكلمات أخرى أو باستخدام كود المنتج."
                : "Try another search term or Product ID."}
            </p>

            <button
              onClick={() => {
                setSearchTerm("");
                setSelectedCategory("all");
              }}
            >
              {isArabic ? "عرض كل المنتجات" : "Show All Products"}
            </button>

          </div>

        )}

      </section>
    </main>
  );
}

export default Shop;