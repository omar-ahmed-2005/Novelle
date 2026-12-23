import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../../config/api";
import { getFavorites, toggleFavorite } from "../../utils/favorites";
import { useLanguage } from "../../context/LanguageContext";

function Favorites() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/products`);
        const data = await res.json();
        const favs = getFavorites();
        setProducts((data.products || []).filter((p) => favs.includes(p.productCode)));
      } catch { setProducts([]); }
      finally { setLoading(false); }
    })();
  }, []);
  return (
    <main style={{ maxWidth: 1100, margin: "0 auto", padding: "40px 16px" }} dir={isArabic ? "rtl" : "ltr"}>
      <h1>{isArabic ? "المفضلة" : "Favorites"}</h1>
      {loading ? <p>{isArabic ? "بيحمّل…" : "Loading…"}</p>
        : products.length === 0 ? (
          <p>{isArabic ? "لسه مفيش حاجة في المفضلة. دوس على القلب في أي منتج يعجبك." : "No favorites yet."} <Link to="/shop">{isArabic ? "روح المتجر" : "Go to shop"}</Link></p>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 16 }}>
            {products.map((p) => (
              <div key={p.productCode} style={{ border: "1px solid #ddd", borderRadius: 14, overflow: "hidden" }}>
                <Link to={`/products/${p.productCode}`}>
                  {p.image && <img src={p.image} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block" }} />}
                </Link>
                <div style={{ padding: 12 }}>
                  <strong>{isArabic ? p.nameAr || p.name : p.name}</strong>
                  <div>{Number(p.price || 0).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}</div>
                  <button onClick={() => { toggleFavorite(p.productCode); setProducts((prev) => prev.filter((x) => x.productCode !== p.productCode)); }} style={{ marginTop: 8, cursor: "pointer" }}>
                    {isArabic ? "شيل من المفضلة" : "Remove"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
    </main>
  );
}
export default Favorites;
