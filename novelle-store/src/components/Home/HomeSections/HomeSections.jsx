import { Link } from "react-router-dom";
import { useLanguage } from "../../../context/LanguageContext";
import { useProducts, productName, formatPrice } from "../../../hooks/useProducts";
import { useCategories } from "../../../hooks/useCategories";
import "../../Home/BestSellers/BestSellers.css";

// سيكشنات الصفحة الرئيسية اللي الأدمن علّم عليها من الداشبورد
// (التصنيفات ← يظهر في الرئيسية + الترتيب + عدد المنتجات).
function collectHomeSections(nodes, path = [], out = []) {
  (nodes || []).forEach((node) => {
    const nodePath = [...path, node.id];
    if (node.showOnHome) out.push({ node, path: nodePath });
    if (node.children?.length) collectHomeSections(node.children, nodePath, out);
  });
  return out;
}

function HomeSections() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const tree = useCategories();
  const { products, loading } = useProducts();

  const sections = collectHomeSections(tree)
    .sort((a, b) => (a.node.homeOrder ?? 0) - (b.node.homeOrder ?? 0));

  if (loading || !sections.length) return null;

  return (
    <>
      {sections.map(({ node, path }) => {
        const items = products
          .filter((p) => Array.isArray(p.categoryPath) && path.every((seg, i) => p.categoryPath[i] === seg))
          .sort((a, b) => (Number(a.sortOrder || 0) || 9999) - (Number(b.sortOrder || 0) || 9999))
          .slice(0, node.homeCount || 4);
        if (!items.length) return null;
        return (
          <section className="best-sellers-section" key={path.join("/")}>
            <div className="best-sellers-container">
              <div className="best-sellers-heading">
                <div>
                  <span className="best-sellers-subtitle">NOVELLE</span>
                  <h2>{isArabic ? node.ar : node.en || node.ar}</h2>
                </div>
                <Link to={`/shop/${path.join("/")}`} className="view-all-products">
                  {isArabic ? "شوف الكل" : "VIEW ALL"}
                </Link>
              </div>
              <div className="curved-products">
                {items.map((product) => (
                  <Link to={`/products/${product.productCode}`} className="curved-product" key={product.productCode}>
                    <div className="curved-product-image">
                      {product.image ? (
                        <img src={product.image} alt={productName(product, isArabic)} loading="lazy" />
                      ) : null}
                    </div>
                    <div className="curved-product-info">
                      <h3>{productName(product, isArabic)}</h3>
                      <p>{formatPrice(product.price)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}

export default HomeSections;
