import { Star } from "lucide-react";
import { useLanguage } from "../../../context/LanguageContext";
import "./Testimonials.css";

const reviews = [
  {
    id: 1,
    name: "Sarah Ahmed",
    nameAr: "سارة أحمد",
    review: "Amazing quality and beautiful packaging. I absolutely loved my order!",
    reviewAr: "جودة ممتازة وتغليف جميل جدًا. حبيت الأوردر بتاعي من أول ما وصل!",
    rating: 5,
  },
  {
    id: 2,
    name: "Omar Hassan",
    nameAr: "عمر حسن",
    review: "The product looks even better in real life. Definitely ordering again!",
    reviewAr: "المنتج طلع أجمل من الصور بكتير. أكيد هطلب تاني!",
    rating: 5,
  },
  {
    id: 3,
    name: "Mariam Ali",
    nameAr: "مريم علي",
    review: "Everything was perfect, from the product quality to the delivery experience.",
    reviewAr: "كل حاجة كانت ممتازة، من جودة المنتج لحد تجربة التوصيل.",
    rating: 5,
  },
];

function Testimonials() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <section className="testimonials-section">
      <div className="testimonials-container">

        <div className="testimonials-heading">
          <span>
            {isArabic ? "آراء عملائنا" : "CUSTOMER REVIEWS"}
          </span>

          <h2>
            {isArabic
              ? "كلمات تعني لنا الكثير"
              : "Words That Mean Everything"}
          </h2>

          <p>
            {isArabic
              ? "سعادتكم هي أجمل ما في تجربة NOVELLE."
              : "Your happiness is the most beautiful part of the NOVELLE experience."}
          </p>
        </div>

        <div className="testimonials-grid">
          {reviews.map((review) => (
            <div className="testimonial-card" key={review.id}>

              <div className="testimonial-stars">
                {Array.from({ length: review.rating }).map((_, index) => (
                  <Star
                    key={index}
                    size={17}
                    fill="currentColor"
                    strokeWidth={1}
                  />
                ))}
              </div>

              <p className="testimonial-text">
                "{isArabic ? review.reviewAr : review.review}"
              </p>

              <div className="testimonial-customer">
                <div className="testimonial-avatar">
                  {(isArabic ? review.nameAr : review.name).charAt(0)}
                </div>

                <h3>
                  {isArabic ? review.nameAr : review.name}
                </h3>
              </div>

            </div>
          ))}
        </div>

      </div>
    </section>
  );
}

export default Testimonials;