import { Link } from "react-router-dom";
import { Medal } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import "./Categories.css";

const categories = [
  {
    id: 1,
    name: "frames",
    image: "https://cdn.papello.com/medium_mount_framed_print_2_88996c9fa4.jpg",
    path: "/shop?category=frames",
  },
  {
    id: 2,
    name: "medallions",
    // الصورة الخارجية القديمة كانت مكسورة، فبنستخدم خلفية متدرجة محلية
    image: null,
    path: "/shop?category=medallions",
  },
  {
    id: 3,
    name: "mugs",
    image: "https://iaaccrafts.com/web/product/big/202305/4d1d6018b0d32840e185c99fd5e1ad37.jpg",
    path: "/shop?category=mugs",
  },
  {
    id: 4,
    name: "accessories",
    image: "https://azhoneypot.com/cdn/shop/files/womens-accessories.png?v=1771540217&width=3840",
    path: "/shop?category=accessories",
  },
  {
    id: 5,
    name: "gifts",
    image: "https://oripack.tianmind.com/images/gift-box-demo-v1.webp",
    path: "/shop?category=gifts",
  },
];

function Categories() {
  const { t } = useLanguage();

  return (
    <section className="categories-section">
      <div className="categories-container">

        <div className="categories-heading">
          <span className="categories-subtitle">
            {t("explore")}
          </span>

          <h2>{t("discover")}</h2>

          <p>{t("discoverDescription")}</p>
        </div>

        <div className="categories-grid">
          {categories.map((category) => (
            <Link
              to={category.path}
              className="category-card"
              key={category.id}
            >
              <div className="category-image-wrapper">
                {category.image ? (
                  <img
                    src={category.image}
                    alt={t(category.name)}
                    className="category-image"
                    loading="lazy"
                  />
                ) : (
                  <div className="category-image-placeholder">
                    <Medal size={64} strokeWidth={1.2} />
                  </div>
                )}
              </div>

              <div className="category-info">
                <h3>{t(category.name)}</h3>
              </div>
            </Link>
          ))}
        </div>

      </div>
    </section>
  );
}

export default Categories;