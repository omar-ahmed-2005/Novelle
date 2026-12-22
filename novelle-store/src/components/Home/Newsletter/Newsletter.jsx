import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import "./Newsletter.css";
import { API_BASE } from "../../../config/api";

function Newsletter() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(`${API_BASE}/api/newsletter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Error");
      }
      setStatus(
        data.alreadySubscribed
          ? isArabic
            ? "الإيميل ده مشترك أصلًا، هتوصلك العروض أول بأول."
            : "Already subscribed."
          : isArabic
            ? "تم الاشتراك! هتكون أول من يعرف جديد NOVELLE."
            : "Subscribed! You will be first to know."
      );
      setEmail("");
    } catch (err) {
      setStatus(
        err.message ||
          (isArabic ? "حصلت مشكلة، جرّب تاني." : "Something went wrong.")
      );
    } finally {
      setBusy(false);
    }
  };

  const ArrowIcon = isArabic ? ArrowLeft : ArrowRight;

  return (
    <section className="newsletter-section">
      <div className="newsletter-container">

        <div className="newsletter-content">
          <div className="newsletter-icon">
            <Mail size={25} strokeWidth={1.4} />
          </div>

          <span className="newsletter-subtitle">
            {isArabic ? "ابقَ على تواصل معنا" : "STAY CONNECTED"}
          </span>

          <h2>
            {isArabic
              ? "كن أول من يعرف جديد NOVELLE"
              : "Be the First to Discover NOVELLE"}
          </h2>

          <p>
            {isArabic
              ? "اشترك في رسائلنا لتصلك أحدث المنتجات والعروض الحصرية."
              : "Subscribe to receive updates about our latest products and exclusive offers."}
          </p>

          <form className="newsletter-form" onSubmit={handleSubmit}>
            <div className="newsletter-input-wrapper">
              <input
                type="email"
                placeholder={
                  isArabic
                    ? "أدخل بريدك الإلكتروني"
                    : "Enter your email address"
                }
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <button type="submit" disabled={busy}>
                <span>
                  {isArabic ? "اشترك الآن" : "SUBSCRIBE"}
                </span>
                <ArrowIcon size={17} />
              </button>
            </div>
          </form>

          {status && <p className="newsletter-status">{status}</p>}
          <span className="newsletter-note">
            {isArabic
              ? "لا رسائل مزعجة، فقط كل ما هو مميز."
              : "No spam. Just beautiful things worth discovering."}
          </span>
        </div>

      </div>
    </section>
  );
}

export default Newsletter;