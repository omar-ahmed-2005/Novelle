import { useLanguage } from "../../context/LanguageContext";
import "./About.css";

function About() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <main className="about-page">

      {/* HERO SECTION */}
      <section className="about-hero">
        <div className="about-hero-content">

          <span className="about-subtitle">
            {isArabic ? "قصتنا وهويتنا" : "OUR STORY & IDENTITY"}
          </span>

          <h1>
            {isArabic
              ? "الأناقة تكمن في التفاصيل"
              : "Elegance Lives in the Details"}
          </h1>

          <p>
            {isArabic
              ? "في NOVELLE نؤمن أن الأشياء الصغيرة تصنع لحظات كبيرة. لذلك نقدم منتجات مختارة بعناية لتضيف لمسة من الجمال والتميز إلى تفاصيل حياتك."
              : "At NOVELLE, we believe that little things create meaningful moments. We bring you carefully selected products that add beauty and elegance to your everyday life."}
          </p>

        </div>
      </section>

      {/* OUR STORY */}
      <section className="about-story">
        <div className="about-story-image">
          <img
            src="https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=1200"
            alt="NOVELLE Lifestyle"
          />
        </div>

        <div className="about-story-content">

          <span className="about-subtitle">
            {isArabic ? "من نحن" : "WHO WE ARE"}
          </span>

          <h2>
            {isArabic
              ? "أكثر من مجرد منتجات"
              : "More Than Just Products"}
          </h2>

          <p>
            {isArabic
              ? "NOVELLE ليست مجرد متجر، بل مساحة تجمع بين الذوق الرفيع والاهتمام بالتفاصيل. نختار منتجاتنا لنساعدك على التعبير عن شخصيتك ومشاركة لحظاتك المميزة مع من تحب."
              : "NOVELLE is more than a store. It is a space where thoughtful details meet refined taste. We select our products to help you express your personality and share meaningful moments with the people you love."}
          </p>

        </div>
      </section>

    </main>
  );
}

export default About;