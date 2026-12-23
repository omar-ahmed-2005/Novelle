import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE } from "../../../config/api";
import { useLanguage } from "../../../context/LanguageContext";

function HomeBanner() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const [banner, setBanner] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/banner`);
        const data = await res.json();
        if (data.banner?.enabled || data.banner?.offerEnabled) setBanner(data.banner);
      } catch { /* من غير بانر */ }
    })();
  }, []);
  if (!banner) return null;
  const endsAt = banner.offerEndsAt ? new Date(banner.offerEndsAt).getTime() : 0;
  const remaining = endsAt - now;
  const showOffer = banner.offerEnabled && remaining > 0;
  const pad = (n) => String(n).padStart(2, "0");
  const countdown = showOffer
    ? `${pad(Math.floor(remaining / 3600000))}:${pad(Math.floor(remaining / 60000) % 60)}:${pad(Math.floor(remaining / 1000) % 60)}`
    : "";
  const offerBar = showOffer ? (
    <div style={{ background: "#8b2635", color: "#fff", textAlign: "center", padding: "12px 16px", fontWeight: 800, fontSize: "clamp(16px,3.5vw,22px)" }}>
      {(isArabic ? banner.offerTextAr : banner.offerTextEn || banner.offerTextAr) || (isArabic ? "العرض بيخلص خلال" : "Offer ends in")} {countdown}
    </div>
  ) : null;
  if (!banner.enabled) return offerBar;
  const title = isArabic ? banner.titleAr : banner.titleEn || banner.titleAr;
  const text = isArabic ? banner.textAr : banner.textEn || banner.textAr;
  const button = isArabic ? banner.buttonAr : banner.buttonEn || banner.buttonAr;
  return (
    <>
    {offerBar}
    <section style={{ padding: "24px 16px 4px" }}>
      <div style={{
        maxWidth: 1200, margin: "0 auto", borderRadius: 20, overflow: "hidden",
        background: banner.image ? `linear-gradient(rgba(10,10,12,.45),rgba(10,10,12,.55)), url(${banner.image}) center/cover` : "linear-gradient(135deg,#8b2635,#3d0f18)",
        color: "#fff", padding: "44px 28px", textAlign: "center",
      }}>
        {title && <h2 style={{ margin: "0 0 10px", fontSize: "clamp(26px,5vw,42px)" }}>{title}</h2>}
        {text && <p style={{ margin: "0 auto 20px", maxWidth: 640, opacity: .92 }}>{text}</p>}
        {button && (
          <Link to={banner.link || "/shop"} style={{ display: "inline-block", background: "#fff", color: "#8b2635", fontWeight: 800, padding: "12px 26px", borderRadius: 999, textDecoration: "none" }}>
            {button}
          </Link>
        )}
      </div>
    </section>
    </>
  );
}
export default HomeBanner;
