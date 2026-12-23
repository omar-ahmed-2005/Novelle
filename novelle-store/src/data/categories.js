// شجرة تصنيفات المتجر — مصدر واحد للحقيقة في الفرونت.
// لإضافة نوع جديد: زوّد عنصر هنا (وفي server/categories.js بنفس الـ id)،
// وهيظهر تلقائيًا في المتجر وفي فورم إضافة المنتج في الداشبورد.

export const categoryTree = [
  {
    id: "frames",
    en: "Frames",
    ar: "براويز",
    children: [
      { id: "players", en: "Players", ar: "لاعبين" },
      { id: "anime", en: "Anime", ar: "أنمي" },
      { id: "nature", en: "Nature", ar: "طبيعة" },
      {
        id: "religious",
        en: "Religious",
        ar: "ديني",
        children: [
          { id: "quran", en: "Quran", ar: "قرآن" },
          { id: "bible", en: "Bible", ar: "إنجيل" },
        ],
      },
    ],
  },
  { id: "medallions", en: "Medallions", ar: "ميداليات" },
  { id: "mugs", en: "Mugs", ar: "مجّات" },
  { id: "accessories", en: "Accessories", ar: "إكسسوارات" },
  { id: "gifts", en: "Gifts", ar: "هدايا" },
];

// يرجع العقدة اللي عند المسار ده، أو null لو المسار مش موجود.
// مثال: findCategoryNode(["frames", "religious"]) -> عقدة "ديني"
export function findCategoryNode(path = [], tree = categoryTree) {
  let nodes = tree;
  let node = null;

  for (const segment of path) {
    node = nodes.find((item) => item.id === segment) || null;
    if (!node) return null;
    nodes = node.children || [];
  }

  return node;
}

// مسار تصنيف المنتج، مع توافق مع المنتجات القديمة اللي عندها category بس.
export function getProductCategoryPath(product) {
  if (Array.isArray(product?.categoryPath) && product.categoryPath.length) {
    return product.categoryPath.map((item) =>
      String(item).trim().toLowerCase()
    );
  }

  const legacy = String(product?.category || "").trim().toLowerCase();
  return legacy ? [legacy] : [];
}

// المنتج يظهر في صفحة تصنيف لو مساره بيبدأ بمسار الصفحة.
// مثال: منتج ["frames","religious","quran"] يظهر في براويز، وفي ديني، وفي قرآن.
export function productMatchesCategoryPath(product, path = []) {
  if (!path.length) return true;
  const productPath = getProductCategoryPath(product);
  return path.every((segment, index) => productPath[index] === segment);
}

export function categoryLabel(node, isArabic) {
  if (!node) return "";
  return isArabic ? node.ar : node.en;
}

// اسم المسار كامل للعرض، مثال: "براويز / ديني / قرآن"
export function categoryPathLabel(path = [], isArabic, tree = categoryTree) {
  const labels = [];
  let nodes = tree;

  for (const segment of path) {
    const node = nodes.find((item) => item.id === segment);
    if (!node) break;
    labels.push(categoryLabel(node, isArabic));
    nodes = node.children || [];
  }

  return labels.join(" / ");
}
