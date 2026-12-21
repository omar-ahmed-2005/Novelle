import { useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import "./Newsletter.css";

function Newsletter() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const [email, setEmail] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!email.trim()) return;

    // سيتم ربط الاشتراك بالـ Backend لاحقًا
    alert(
      isArabic
        ? "شكرًا لاهتمامك بـ NOVELLE!"
        : "Thank you for your interest in NOVELLE!"
    );

    setEmail("");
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

              <button type="submit">
                <span>
                  {isArabic ? "اشترك الآن" : "SUBSCRIBE"}
                </span>
                <ArrowIcon size={17} />
              </button>
            </div>
          </form>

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