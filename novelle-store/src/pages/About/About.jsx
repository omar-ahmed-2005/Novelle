import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import "./About.css";

function About() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <main className="about-page">
      <section className="about-hero">
        <div className="about-hero-content">
          <span className="about-subtitle">
            {isArabic ? "قصتنا وهويتنا" : "OUR STORY & IDENTITY"}
          </span>
          <h1>
            {isArabic ? "برواز يحكي حكايتك" : "A Frame That Tells Your Story"}
          </h1>
          <p>
            {isArabic
              ? "NOVELLE متجر مصري متخصص في البروايز والهدايا اللي ليها معنى: لاعبين، أنمي، طبيعة، وديني، بمقاسات متعددة وطباعة عالية الجودة داخل إطار أنيق يليق بأي حيطة."
              : "NOVELLE is an Egyptian store for framed posters and meaningful gifts: players, anime, nature, and religious art, in multiple sizes with high-quality printing inside an elegant frame for any wall."}
          </p>
        </div>
      </section>

      <section className="about-story">
        <div className="about-story-image">
          <img
            src="https://images.unsplash.com/photo-1513519245088-0e12902e5a38?q=80&w=1200"
            alt="NOVELLE framed posters"
          />
        </div>
        <div className="about-story-content">
          <span className="about-subtitle">
            {isArabic ? "من نحن" : "WHO WE ARE"}
          </span>
          <h2>
            {isArabic ? "اتولدنا من حب التفاصيل" : "Born From a Love of Details"}
          </h2>
          <p>
            {isArabic
              ? "بدأنا NOVELLE لأننا مؤمنين إن الحيطة الفاضية فرصة ضايعة. كل برواز عندنا بيتصمم ويتطبع بعناية: ألوان زاهية، تفاصيل واضحة، وإطار متين، عشان القطعة اللي توصلك تبقى جاهزة تتعلّق على طول وتغيّر شكل المكان."
              : "We started NOVELLE because an empty wall is a missed opportunity. Every frame is designed and printed with care: vivid colors, sharp details, and a sturdy frame, ready to hang the moment it arrives."}
          </p>
          <p>
            {isArabic
              ? "وعشان الهدية الحلوة ما بتتنسيش، عملنا مجموعات جاهزة بسعر أحلى لما تاخد كذا قطعة مع بعض، وبنوصل لكل محافظات مصر والدفع عند الاستلام."
              : "And because a great gift is never forgotten, we made ready-made collections at a better price when you take a set together. We deliver across Egypt with cash on delivery."}
          </p>
        </div>
      </section>

      <section className="about-story">
        <div className="about-story-content">
          <span className="about-subtitle">
            {isArabic ? "ليه NOVELLE؟" : "WHY NOVELLE?"}
          </span>
          <h2>{isArabic ? "وعدنا ليك" : "Our Promise"}</h2>
          <p>
            {isArabic
              ? "جودة طباعة تليق بذكرياتك، مقاسات تناسب أي مساحة، أسعار واضحة من غير مفاجآت، وتأكيد طلبك على واتساب قبل الشحن. ولو وصلتك قطعة فيها عيب، بنبدلها أو نرجعلك فلوسك خلال 3 أيام من الاستلام."
              : "Print quality worthy of your memories, sizes for any space, clear prices with no surprises, and WhatsApp order confirmation before shipping. If a piece arrives damaged, we replace it or refund you within 3 days of delivery."}
          </p>
          <p>
            <Link to="/shop">{isArabic ? "شوف المتجر" : "Visit the shop"}</Link>
            {" · "}
            <Link to="/collections">{isArabic ? "شوف المجموعات" : "See collections"}</Link>
          </p>
        </div>
        <div className="about-story-image">
          <img
            src="https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?q=80&w=1200"
            alt="NOVELLE home decor"
          />
        </div>
      </section>
    </main>
  );
}

export default About;
