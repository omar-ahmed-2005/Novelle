import {
  Gem,
  PackageCheck,
  Truck,
  Heart
} from "lucide-react";

import { useLanguage } from "../../../context/LanguageContext";
import "./WhyChooseUs.css";

const features = [
  {
    id: 1,
    icon: Gem,
    title: "Premium Quality",
    arabicTitle: "جودة مميزة",
    description: "Carefully selected products with attention to every detail.",
    arabicDescription: "منتجات مختارة بعناية واهتمام بأدق التفاصيل."
  },
  {
    id: 2,
    icon: PackageCheck,
    title: "Elegant Packaging",
    arabicTitle: "تغليف أنيق",
    description: "Beautiful packaging that makes every order special.",
    arabicDescription: "تغليف أنيق يجعل كل طلب تجربة مميزة."
  },
  {
    id: 3,
    icon: Truck,
    title: "Fast Delivery",
    arabicTitle: "توصيل سريع",
    description: "We deliver your favorite pieces all across Egypt.",
    arabicDescription: "نوصل منتجاتك المفضلة إلى جميع أنحاء مصر."
  },
  {
    id: 4,
    icon: Heart,
    title: "Made With Care",
    arabicTitle: "اهتمام بكل التفاصيل",
    description: "Every piece is chosen to make your moments special.",
    arabicDescription: "كل قطعة مختارة لتضيف لمسة مميزة للحظاتك."
  }
];

function WhyChooseUs() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <section className="why-choose-section">

      <div className="why-choose-container">

        {/* HEADING */}

        <div className="why-choose-heading">

          <span className="why-choose-subtitle">
            {isArabic ? "تجربة NOVELLE" : "THE NOVELLE EXPERIENCE"}
          </span>

          <h2>
            {isArabic
              ? "أكثر من مجرد تسوق"
              : "More Than Just Shopping"}
          </h2>

          <p>
            {isArabic
              ? "نهتم بكل تفصيلة لنقدم لك تجربة تستحق التميز."
              : "We care about every detail to give you an experience worth remembering."}
          </p>

        </div>

        {/* FEATURES */}

        <div className="why-choose-grid">

          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <div className="why-choose-card" key={feature.id}>

                <div className="why-choose-icon">
                  <Icon size={27} strokeWidth={1.4} />
                </div>

                <span className="why-choose-number">
                  0{feature.id}
                </span>

                <h3>
                  {isArabic
                    ? feature.arabicTitle
                    : feature.title}
                </h3>

                <p>
                  {isArabic
                    ? feature.arabicDescription
                    : feature.description}
                </p>

              </div>
            );
          })}

        </div>

      </div>

    </section>
  );
}

export default WhyChooseUs;