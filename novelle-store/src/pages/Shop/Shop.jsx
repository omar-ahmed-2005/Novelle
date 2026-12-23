import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  ArrowUpLeft,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import {
  findCategoryNode,
  productMatchesCategoryPath,
  categoryLabel,
} from "../../data/categories";
import "./Shop.css";

import { API_BASE } from "../../config/api";
import { useCategories } from "../../hooks/useCategories";
import {
  sizePricesVary,
  isProductOutOfStock,
} from "../../utils/productSizes";

const API_URL = `${API_BASE}/api/products`;


function Shop() {
  const categoryTree = useCategories();
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();

  // مسار التصنيف من اللينك: /shop/frames/religious/quran
  // أو من الـ query: /shop?category=frames (لينكات تصنيفات الهوم)
  const pathSegments = (params["*"] || "")
    .split("/")
    .map((segment) => segment.trim().toLowerCase())
    .filter(Boolean);

  const querySegments = (searchParams.get("category") || "")
    .split("/")
    .map((segment) => segment.trim().toLowerCase())
    .filter(Boolean);

  const categoryPath = pathSegments.length
    ? pathSegments
    : querySegments;

  const currentNode = categoryPath.length
    ? findCategoryNode(categoryPath, categoryTree)
    : null;
  const invalidPath = categoryPath.length > 0 && !currentNode;

  // لو التصنيف له أنواع فرعية، نعرض الأنواع الأول بدل المنتجات،
  // إلا لو العميل اختار "عرض الكل" (?view=all).
  const showSubcategories =
    Boolean(currentNode?.children?.length) &&
    searchParams.get("view") !== "all";

  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("featured");

  // فلتر الخصم من بانر "دلع نفسك": /shop?discount=30
  const minDiscount = Number(searchParams.get("discount") || 0);
  const [shuffleSeed] = useState(() => Math.random());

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

    const matchesCategory = productMatchesCategoryPath(
      product,
      categoryPath
    );

    const matchesDiscount =
      !minDiscount || Number(product.discount || 0) >= minDiscount;

    return (
      matchesCategory &&
      matchesDiscount &&
      (matchesCode ||
        matchesName ||
        matchesCategoryName ||
        search === "")
    );
  });

  // SORT PRODUCTS
  if (minDiscount && sortBy === "featured") {
    // ترتيب عشوائي ثابت طول الزيارة لمنتجات الخصم
    filteredProducts = filteredProducts
      .map((product, index) => ({
        product,
        key: Math.sin(shuffleSeed * 1000 + index * 7919),
      }))
      .sort((a, b) => a.key - b.key)
      .map(({ product }) => product);
  } else if (sortBy === "price-low") {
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
            {minDiscount
              ? isArabic
                ? `خصومات ${minDiscount}% وأكتر`
                : `${minDiscount}% OFF and more`
              : currentNode
                ? categoryLabel(currentNode, isArabic)
                : isArabic
                  ? "متجرنا"
                  : "Our Collection"}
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
          <button
            className={categoryPath.length === 0 ? "active" : ""}
            onClick={() => navigate("/shop")}
          >
            {isArabic ? "كل المنتجات" : "All Products"}
          </button>

          {categoryTree.map((category) => (
            <button
              key={category.id}
              className={
                categoryPath[0] === category.id ? "active" : ""
              }
              onClick={() => navigate(`/shop/${category.id}`)}
            >
              {categoryLabel(category, isArabic)}
            </button>
          ))}
        </div>

        {/* BREADCRUMB */}
        {categoryPath.length > 0 && !invalidPath && (
          <nav className="shop-breadcrumb">
            <Link to="/shop">{isArabic ? "المتجر" : "Shop"}</Link>
            {categoryPath.map((segment, index) => {
              const node = findCategoryNode(
                categoryPath.slice(0, index + 1),
                categoryTree
              );
              return (
                <span key={segment}>
                  {" / "}
                  <Link
                    to={`/shop/${categoryPath
                      .slice(0, index + 1)
                      .join("/")}`}
                  >
                    {categoryLabel(node, isArabic)}
                  </Link>
                </span>
              );
            })}
          </nav>
        )}

        {invalidPath ? (
          <div className="shop-empty-state">
            <Search size={35} />
            <h2>
              {isArabic ? "التصنيف ده مش موجود" : "Category Not Found"}
            </h2>
            <button onClick={() => navigate("/shop")}>
              {isArabic ? "ارجع للمتجر" : "Back to Shop"}
            </button>
          </div>
        ) : showSubcategories ? (
          /* أنواع فرعية: براويز -> لاعبين / أنمي / طبيعة / ديني */
          <>
            <div className="shop-subcategories">
              {currentNode.children.map((child) => {
                const childPath = [...categoryPath, child.id];
                const count = products.filter((product) =>
                  productMatchesCategoryPath(product, childPath)
                ).length;

                return (
                  <Link
                    key={child.id}
                    to={`/shop/${childPath.join("/")}`}
                    className="shop-subcategory-card"
                  >
                    <h3>{categoryLabel(child, isArabic)}</h3>
                    <span>
                      {isArabic
                        ? `${count} منتجات`
                        : `${count} Products`}
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="shop-view-all">
              <Link
                to={`/shop/${categoryPath.join("/")}?view=all`}
                className="shop-view-all-btn"
              >
                {isArabic
                  ? `عرض كل منتجات ${categoryLabel(currentNode, true)}`
                  : `View All ${categoryLabel(currentNode, false)}`}
              </Link>
            </div>
          </>
        ) : (
          <>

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

                    {isProductOutOfStock(product) && (
                      <span className="shop-product-out-of-stock">
                        {isArabic ? "خلص من المخزون" : "Out of stock"}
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
                        {sizePricesVary(product) &&
                          (isArabic ? "يبدأ من " : "From ")}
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
              {minDiscount
                ? isArabic
                  ? `مفيش منتجات عليها خصم ${minDiscount}% دلوقتي، شوف كل المنتجات أو استنى العرض الجاي.`
                  : `No products with ${minDiscount}% discount right now.`
                : isArabic
                  ? "جرب البحث بكلمات أخرى أو باستخدام كود المنتج."
                  : "Try another search term or Product ID."}
            </p>

            <button
              onClick={() => {
                setSearchTerm("");
                navigate("/shop");
              }}
            >
              {isArabic ? "عرض كل المنتجات" : "Show All Products"}
            </button>

          </div>

        )}
          </>
        )}

      </section>
    </main>
  );
}

export default Shop;