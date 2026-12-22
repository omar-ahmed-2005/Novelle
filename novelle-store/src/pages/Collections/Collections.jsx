import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, RefreshCw } from "lucide-react";
import { API_BASE } from "../../config/api";
import { useCart } from "../../context/CartContext";
import { useLanguage } from "../../context/LanguageContext";
import "./Collections.css";

export default function Collections() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const { addToCart } = useCart();
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/collections`);
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.message || "Error");
        setCollections(data.collections || []);
      } catch {
        setError(
          isArabic
            ? "حدث خطأ أثناء تحميل المجموعات. حاول مرة أخرى."
            : "Failed to load collections."
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isArabic]);

  const handleAdd = (collection) => {
    addToCart(
      {
        id: `COL-${collection.id}`,
        productCode: `COL-${collection.id}`,
        type: "collection",
        collectionId: collection.id,
        name: collection.name,
        nameAr: collection.nameAr,
        image: collection.image,
        price: Number(collection.bundlePrice),
        oldPrice: collection.originalTotal,
        stock: collection.availableStock,
      },
      1
    );
    setAddedId(collection.id);
    setTimeout(() => setAddedId(null), 2000);
  };

  return (
    <main className="collections-page">
      <section className="collections-hero">
        <span>{isArabic ? "مجموعات NOVELLE" : "NOVELLE COLLECTIONS"}</span>
        <h1>{isArabic ? "المجموعات" : "Collections"}</h1>
        <p>
          {isArabic
            ? "خد كذا قطعة مع بعض بسعر أحلى من كل واحدة لوحدها."
            : "Take a set together for a better price than each piece alone."}
        </p>
      </section>

      {loading ? (
        <div className="collections-empty">
          <RefreshCw size={28} />
          <p>{isArabic ? "جاري تحميل المجموعات..." : "Loading..."}</p>
        </div>
      ) : error ? (
        <div className="collections-empty">
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>
            {isArabic ? "إعادة المحاولة" : "Try again"}
          </button>
        </div>
      ) : collections.length === 0 ? (
        <div className="collections-empty">
          <h2>{isArabic ? "لسه مفيش مجموعات" : "No collections yet"}</h2>
          <p>{isArabic ? "استنى عروض المجموعات قريب، أو شوف المتجر." : "Check the shop meanwhile."}</p>
          <Link to="/shop" className="collections-shop-link">
            {isArabic ? "روح المتجر" : "Go to shop"}
          </Link>
        </div>
      ) : (
        <section className="collections-grid">
          {collections.map((collection) => {
            const outOfStock = !collection.availableStock;
            return (
              <article className="collection-card" key={collection.id}>
                <div className="collection-image">
                  {collection.image ? (
                    <img src={collection.image} alt={isArabic ? collection.nameAr : collection.name} loading="lazy" />
                  ) : (
                    <div className="collection-placeholder">
                      {(collection.products || []).slice(0, 3).map((p) =>
                        p.image ? <img key={p.productCode} src={p.image} alt="" loading="lazy" /> : null
                      )}
                    </div>
                  )}
                  {collection.savings > 0 && (
                    <span className="collection-save">
                      {isArabic ? `وفّر ${collection.savings} ج.م` : `Save ${collection.savings} EGP`}
                    </span>
                  )}
                </div>
                <div className="collection-info">
                  <h3>{isArabic ? collection.nameAr || collection.name : collection.name || collection.nameAr}</h3>
                  {(isArabic ? collection.descriptionAr : collection.description) && (
                    <p>{isArabic ? collection.descriptionAr : collection.description}</p>
                  )}
                  <ul className="collection-products">
                    {(collection.products || []).map((p) => (
                      <li key={p.productCode}>
                        <Link to={`/products/${p.productCode}`}>
                          {(isArabic ? p.nameAr : p.name) || p.nameAr || p.name}
                        </Link>
                        <span>{p.price} {isArabic ? "ج.م" : "EGP"}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="collection-pricing">
                    <strong>{Number(collection.bundlePrice).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}</strong>
                    {collection.originalTotal > collection.bundlePrice && (
                      <s>{Number(collection.originalTotal).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}</s>
                    )}
                  </div>
                  <button
                    className="collection-add"
                    disabled={outOfStock}
                    onClick={() => handleAdd(collection)}
                  >
                    <ShoppingBag size={17} />
                    {outOfStock
                      ? isArabic ? "خلص من المخزون" : "Out of stock"
                      : addedId === collection.id
                        ? isArabic ? "اتضافت للسلة ✅" : "Added ✅"
                        : isArabic ? "ضيف المجموعة للسلة" : "Add collection to cart"}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
