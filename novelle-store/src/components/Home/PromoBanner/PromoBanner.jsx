import { Link } from "react-router-dom";
import { ArrowUpLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import "./PromoBanner.css";

function PromoBanner() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <section className="promo-banner">
      <div className="promo-banner-content">

        <span className="promo-banner-label">
          {isArabic ? "عروض حصرية من NOVELLE" : "EXCLUSIVE NOVELLE OFFERS"}
        </span>

        <h2>
          {isArabic ? (
            <>
              دلّع نفسك بخصومات تصل إلى
              <span> 30%</span>
            </>
          ) : (
            <>
              A LITTLE LUXURY,
              <span> UP TO 30% OFF</span>
            </>
          )}
        </h2>

        <p>
          {isArabic
            ? "اكتشف مجموعتنا المميزة واستمتع بعروضنا لفترة محدودة."
            : "Explore our exclusive collection and enjoy limited-time offers."}
        </p>

        <Link to="/shop?discount=30" className="promo-banner-button">
          {isArabic ? "تسوق العروض" : "SHOP OFFERS"}

          {isArabic ? (
            <ArrowUpLeft size={18} />
          ) : (
            <ArrowUpRight size={18} />
          )}
        </Link>

      </div>

      <div className="promo-banner-decoration">
        <span>30</span>
        <span>%</span>
      </div>

    </section>
  );
}

export default PromoBanner;