import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import "./NotFound.css";

function NotFound() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <section className="not-found-page">
      <span className="not-found-code">404</span>

      <h1>
        {isArabic ? "الصفحة دي مش موجودة" : "Page Not Found"}
      </h1>

      <p>
        {isArabic
          ? "اللينك اللي فتحته مش موجود أو اتنقل. ارجع للرئيسية أو كمّل تسوق من المتجر."
          : "The page you opened does not exist or has moved. Head back home or keep shopping."}
      </p>

      <div className="not-found-actions">
        <Link to="/" className="not-found-btn">
          {isArabic ? "الرئيسية" : "Home"}
        </Link>

        <Link to="/shop" className="not-found-btn not-found-btn-outline">
          {isArabic ? "المتجر" : "Shop"}
        </Link>
      </div>
    </section>
  );
}

export default NotFound;
