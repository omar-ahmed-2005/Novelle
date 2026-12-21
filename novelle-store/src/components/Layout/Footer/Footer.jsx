import { useLanguage } from "../../../context/LanguageContext";
import "./Footer.css";

function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="footer">
      <div className="footer-container">

        {/* Brand Information */}
        <div className="footer-brand">

          <div className="footer-brand-name" dir="ltr">
            <h2>NOVELLE<span>.</span></h2>
          </div>

          <p>{t("footerDescription")}</p>
        </div>

        {/* Quick Links */}
        <div className="footer-links">
          <h3>{t("quickLinks")}</h3>

          <a href="/">{t("home")}</a>
          <a href="/products">{t("shop")}</a>
          <a href="/about">{t("about")}</a>
          <a href="/contact">{t("contact")}</a>
        </div>

        {/* Customer Service */}
        <div className="footer-links">
          <h3>{t("customerService")}</h3>

          <a href="/shipping">{t("shippingPolicy")}</a>
          <a href="/returns">{t("returnPolicy")}</a>
          <a href="/faq">{t("faqs")}</a>
          <a href="/track-order">{t("trackOrder")}</a>
        </div>

        {/* Contact */}
        <div className="footer-contact">
          <h3>{t("stayConnected")}</h3>

          <a href="#" target="_blank" rel="noreferrer">
            Instagram
          </a>

          <a href="#" target="_blank" rel="noreferrer">
            Facebook
          </a>

          <a href="#" target="_blank" rel="noreferrer">
            WhatsApp
          </a>

          <a href="mailto:info@novelle.com">
            {t("email")}
          </a>

          <a href="#" className="community-link">
            {t("joinCommunity")} ↗
          </a>
        </div>

      </div>

      <div className="footer-bottom">
        <p>{t("copyright")}</p>
        <p>{t("designedWithElegance")}</p>
      </div>

    </footer>
  );
}

export default Footer;