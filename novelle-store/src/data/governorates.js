// محافظات مصر الـ27 — القيمة بالإنجليزي (زي مناطق الشحن في الباك إند)
// والاسم اللي بيظهر للعميل بالعربي.
export const governorates = [
  { value: "Sharqia", labelAr: "الشرقية" },
  { value: "Cairo", labelAr: "القاهرة" },
  { value: "Giza", labelAr: "الجيزة" },
  { value: "Alexandria", labelAr: "الإسكندرية" },
  { value: "Dakahlia", labelAr: "الدقهلية" },
  { value: "Qalyubia", labelAr: "القليوبية" },
  { value: "Gharbia", labelAr: "الغربية" },
  { value: "Monufia", labelAr: "المنوفية" },
  { value: "Beheira", labelAr: "البحيرة" },
  { value: "Kafr El Sheikh", labelAr: "كفر الشيخ" },
  { value: "Damietta", labelAr: "دمياط" },
  { value: "Port Said", labelAr: "بورسعيد" },
  { value: "Ismailia", labelAr: "الإسماعيلية" },
  { value: "Suez", labelAr: "السويس" },
  { value: "Fayoum", labelAr: "الفيوم" },
  { value: "Beni Suef", labelAr: "بني سويف" },
  { value: "Minya", labelAr: "المنيا" },
  { value: "Asyut", labelAr: "أسيوط" },
  { value: "Sohag", labelAr: "سوهاج" },
  { value: "Qena", labelAr: "قنا" },
  { value: "Luxor", labelAr: "الأقصر" },
  { value: "Aswan", labelAr: "أسوان" },
  { value: "Red Sea", labelAr: "البحر الأحمر" },
  { value: "New Valley", labelAr: "الوادي الجديد" },
  { value: "Matrouh", labelAr: "مطروح" },
  { value: "North Sinai", labelAr: "شمال سيناء" },
  { value: "South Sinai", labelAr: "جنوب سيناء" },
];

export const governorateLabel = (value, isArabic = true) => {
  const found = governorates.find((g) => g.value === value);
  if (!found) return value || "";
  return isArabic ? found.labelAr : found.value;
};
