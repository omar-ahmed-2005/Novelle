import { createContext, useContext, useState, useEffect } from "react";

const LanguageContext = createContext();

const translations = {
  EN: {
    // Navbar
    home: "Home",
    shop: "Shop",
    collections: "Collections",
    about: "About Us",
    contact: "Contact",

    // Categories
    explore: "EXPLORE NOVELLE",
    discover: "Discover Our Collections",
    discoverDescription: "Find something special for every moment.",
    frames: "Frames",
    medallions: "Medallions",
    mugs: "Mugs",
    accessories: "Accessories",
    gifts: "Gifts",

    // Footer
    footerDescription:
      "Discover elegance in every detail. We bring carefully selected products to make your everyday life special.",
    quickLinks: "Quick Links",
    customerService: "Customer Service",
    shippingPolicy: "Shipping Policy",
    returnPolicy: "Return Policy",
    faqs: "FAQs",
    trackOrder: "Track Order",
    stayConnected: "Stay Connected",
    email: "Email",
    joinCommunity: "Join Our Community",
    copyright: "© 2026 NOVELLE. All Rights Reserved.",
    designedWithElegance: "Designed with Elegance.",
  },

  AR: {
    // Navbar
    home: "الرئيسية",
    shop: "المتجر",
    collections: "المجموعات",
    about: "من نحن",
    contact: "تواصل معنا",

    // Categories
    explore: "اكتشف NOVELLE",
    discover: "اكتشف مجموعاتنا",
    discoverDescription: "اكتشف منتجات مميزة لكل لحظة.",
    frames: "براويز",
    medallions: "ميداليات",
    mugs: "مجّات",
    accessories: "إكسسوارات",
    gifts: "هدايا",

    // Footer
    footerDescription:
      "اكتشف الأناقة في كل التفاصيل. نقدم لك منتجات مختارة بعناية لتجعل حياتك اليومية أكثر تميزًا.",
    quickLinks: "روابط سريعة",
    customerService: "خدمة العملاء",
    shippingPolicy: "سياسة الشحن",
    returnPolicy: "سياسة الاسترجاع",
    faqs: "الأسئلة الشائعة",
    trackOrder: "تتبع طلبك",
    stayConnected: "تواصل معنا",
    email: "البريد الإلكتروني",
    joinCommunity: "انضم إلى مجتمعنا",
    copyright: "© 2026 NOVELLE. جميع الحقوق محفوظة.",
    designedWithElegance: "صُمم بأناقة.",
  },
};

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(
    () => localStorage.getItem("novelle-language") || "AR"
  );

  useEffect(() => {
    document.documentElement.lang = language === "AR" ? "ar" : "en";
    document.documentElement.dir = language === "AR" ? "rtl" : "ltr";

    localStorage.setItem("novelle-language", language);
  }, [language]);

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === "EN" ? "AR" : "EN"));
  };

  const t = (key) => translations[language][key] || key;

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
