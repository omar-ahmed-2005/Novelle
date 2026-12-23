import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../config/api";

// تقييمات + منتجات مشابهة تحت صفحة المنتج
function Stars({ value, onPick }) {
  return (
    <span style={{ fontSize: 22, letterSpacing: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onPick} onClick={() => onPick && onPick(n)}
          style={{ background: "none", border: "none", cursor: onPick ? "pointer" : "default", color: n <= value ? "#e6a23c" : "#bbb", fontSize: 22, padding: 0 }}>
          ★
        </button>
      ))}
    </span>
  );
}

export default function ProductExtras({ product, isArabic }) {
  const [reviews, setReviews] = useState([]);
  const [average, setAverage] = useState(0);
  const [similar, setSimilar] = useState([]);
  const [form, setForm] = useState({ name: "", rating: 5, comment: "" });
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!product?.productCode) return;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/reviews/${encodeURIComponent(product.productCode)}`);
        const data = await res.json();
        if (data.success) { setReviews(data.reviews || []); setAverage(data.average || 0); }
      } catch { /* ignore */ }
      try {
        const res = await fetch(`${API_BASE}/api/products`);
        const data = await res.json();
        const path = product.categoryPath || [product.category].filter(Boolean);
        const same = (data.products || []).filter((p) =>
          p.productCode !== product.productCode &&
          Array.isArray(p.categoryPath) &&
          path.every((seg, i) => p.categoryPath[i] === seg));
        const fallback = (data.products || []).filter((p) => p.productCode !== product.productCode);
        setSimilar((same.length ? same : fallback).slice(0, 4));
      } catch { /* ignore */ }
    })();
  }, [product?.productCode]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/api/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productCode: product.productCode, ...form }),
      });
      const data = await res.json();
      setMessage(data.message || "");
      if (data.success) setForm({ name: "", rating: 5, comment: "" });
    } catch { setMessage(isArabic ? "حصلت مشكلة، جرّب تاني." : "Something went wrong."); }
  };

  const box = { maxWidth: 1100, margin: "0 auto", padding: "10px 16px 40px" };
  return (
    <div style={box} dir={isArabic ? "rtl" : "ltr"}>
      <section>
        <h2>{isArabic ? "تقييمات العملاء" : "Customer Reviews"} {reviews.length > 0 && <>— <Stars value={Math.round(average)} /> {average} ({reviews.length})</>}</h2>
        {reviews.length === 0
          ? <p>{isArabic ? "لسه مفيش تقييمات، كن أول واحد يقيّم." : "No reviews yet."}</p>
          : reviews.map((r) => (
            <div key={r.id} style={{ borderBottom: "1px solid #e5e0d8", padding: "10px 0" }}>
              <strong>{r.name}</strong> <Stars value={r.rating} />
              {r.comment && <p style={{ margin: "6px 0 0" }}>{r.comment}</p>}
            </div>
          ))}
        <form onSubmit={submit} style={{ display: "grid", gap: 10, maxWidth: 480, marginTop: 18 }}>
          <strong>{isArabic ? "قيّم المنتج" : "Write a review"}</strong>
          <Stars value={form.rating} onPick={(rating) => setForm({ ...form, rating })} />
          <input required placeholder={isArabic ? "اسمك" : "Your name"} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ padding: 10, borderRadius: 9, border: "1px solid #ccc" }} />
          <textarea placeholder={isArabic ? "رأيك في المنتج (اختياري)" : "Your review (optional)"} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} style={{ padding: 10, borderRadius: 9, border: "1px solid #ccc", minHeight: 80 }} />
          <button type="submit" style={{ padding: "11px 18px", borderRadius: 9, border: "none", background: "#8b2635", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
            {isArabic ? "ابعت التقييم" : "Submit review"}
          </button>
          {message && <p style={{ margin: 0 }}>{message}</p>}
        </form>
      </section>

      {similar.length > 0 && (
        <section style={{ marginTop: 36 }}>
          <h2>{isArabic ? "منتجات مشابهة" : "You may also like"}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(200px,1fr))", gap: 16 }}>
            {similar.map((p) => (
              <Link key={p.productCode} to={`/products/${p.productCode}`} style={{ textDecoration: "none", color: "inherit", border: "1px solid #e5e0d8", borderRadius: 14, overflow: "hidden" }}>
                {p.image && <img src={p.image} alt="" loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block" }} />}
                <div style={{ padding: 12 }}>
                  <strong>{isArabic ? p.nameAr || p.name : p.name}</strong>
                  <div>{Number(p.price || 0).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
