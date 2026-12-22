// أسعار الشحن الافتراضية لكل محافظات مصر (27 محافظة)،
// محسوبة حسب البعد عن الشرقية. الأدمن يقدر يعدّل أي سعر من الداشبورد،
// وساعتها سعر الداشبورد هو اللي يمشي (بيتخزن في Firestore وبيغطي الافتراضي).
const DEFAULT_SHIPPING_ZONES = [
  // الشرقية نفسها
  { governorate: "Sharqia", governorateAr: "الشرقية", cost: 50, deliveryDays: 2 },
  // قريبة من الشرقية: 60-70
  { governorate: "Dakahlia", governorateAr: "الدقهلية", cost: 60, deliveryDays: 2 },
  { governorate: "Qalyubia", governorateAr: "القليوبية", cost: 60, deliveryDays: 2 },
  { governorate: "Ismailia", governorateAr: "الإسماعيلية", cost: 60, deliveryDays: 2 },
  { governorate: "Gharbia", governorateAr: "الغربية", cost: 60, deliveryDays: 2 },
  { governorate: "Port Said", governorateAr: "بورسعيد", cost: 70, deliveryDays: 3 },
  { governorate: "Damietta", governorateAr: "دمياط", cost: 70, deliveryDays: 3 },
  { governorate: "Monufia", governorateAr: "المنوفية", cost: 70, deliveryDays: 3 },
  // القاهرة والجيزة
  { governorate: "Cairo", governorateAr: "القاهرة", cost: 70, deliveryDays: 3 },
  { governorate: "Giza", governorateAr: "الجيزة", cost: 70, deliveryDays: 3 },
  // متوسطة البعد: 80-90
  { governorate: "Beheira", governorateAr: "البحيرة", cost: 80, deliveryDays: 3 },
  { governorate: "Kafr El Sheikh", governorateAr: "كفر الشيخ", cost: 80, deliveryDays: 3 },
  { governorate: "Fayoum", governorateAr: "الفيوم", cost: 80, deliveryDays: 3 },
  { governorate: "Beni Suef", governorateAr: "بني سويف", cost: 80, deliveryDays: 3 },
  { governorate: "Suez", governorateAr: "السويس", cost: 80, deliveryDays: 3 },
  { governorate: "Alexandria", governorateAr: "الإسكندرية", cost: 90, deliveryDays: 4 },
  { governorate: "North Sinai", governorateAr: "شمال سيناء", cost: 90, deliveryDays: 4 },
  // بعيدة: 90-100
  { governorate: "Minya", governorateAr: "المنيا", cost: 90, deliveryDays: 4 },
  { governorate: "Asyut", governorateAr: "أسيوط", cost: 90, deliveryDays: 4 },
  { governorate: "Sohag", governorateAr: "سوهاج", cost: 95, deliveryDays: 5 },
  { governorate: "Qena", governorateAr: "قنا", cost: 95, deliveryDays: 5 },
  { governorate: "Luxor", governorateAr: "الأقصر", cost: 100, deliveryDays: 5 },
  { governorate: "Aswan", governorateAr: "أسوان", cost: 100, deliveryDays: 6 },
  { governorate: "Red Sea", governorateAr: "البحر الأحمر", cost: 100, deliveryDays: 5 },
  { governorate: "New Valley", governorateAr: "الوادي الجديد", cost: 100, deliveryDays: 6 },
  { governorate: "Matrouh", governorateAr: "مطروح", cost: 100, deliveryDays: 5 },
  { governorate: "South Sinai", governorateAr: "جنوب سيناء", cost: 100, deliveryDays: 5 },
].map((zone) => ({
  id: `default-${zone.governorate.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  ...zone,
  active: true,
  notes: "",
  isDefault: true,
}));

// دمج الافتراضي مع اللي في Firestore: اللي في Firestore يكسب،
// والباقي بيظهر بالسعر الافتراضي، فكل المحافظات موجودة دايمًا.
function mergeShippingZones(firestoreZones) {
  const byGovernorate = new Map();
  for (const zone of DEFAULT_SHIPPING_ZONES) {
    byGovernorate.set(zone.governorate, { ...zone });
  }
  for (const zone of firestoreZones || []) {
    if (!zone?.governorate) continue;
    const fallback = byGovernorate.get(zone.governorate);
    byGovernorate.set(zone.governorate, {
      ...(fallback || {}),
      ...zone,
      governorateAr:
        zone.governorateAr || fallback?.governorateAr || zone.governorate,
      isDefault: false,
    });
  }
  return [...byGovernorate.values()];
}

function defaultZoneFor(governorate) {
  return (
    DEFAULT_SHIPPING_ZONES.find(
      (zone) => zone.governorate === governorate
    ) || null
  );
}

module.exports = { DEFAULT_SHIPPING_ZONES, mergeShippingZones, defaultZoneFor };
