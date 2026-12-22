// شجرة تصنيفات المتجر — نفس الـ ids اللي في src/data/categories.js في الفرونت.
// لإضافة نوع جديد: زوّده هنا وفي الفرونت بنفس الـ id.

const categoryTree = [
  {
    id: "frames",
    children: [
      { id: "players" },
      { id: "anime" },
      { id: "nature" },
      {
        id: "religious",
        children: [{ id: "quran" }, { id: "bible" }],
      },
    ],
  },
  { id: "medallions" },
  { id: "mugs" },
  { id: "accessories" },
  { id: "gifts" },
];

// يتحقق إن المسار موجود فعلًا في الشجرة، ويرجعه منظف أو null.
// مثال: ["frames", "religious", "quran"] صح، ["frames", "quran"] غلط.
function validateCategoryPath(path) {
  if (!Array.isArray(path) || path.length === 0 || path.length > 3) {
    return null;
  }

  const normalized = path.map((item) =>
    String(item || "").trim().toLowerCase()
  );

  let nodes = categoryTree;

  for (const segment of normalized) {
    const node = nodes.find((item) => item.id === segment);
    if (!node) return null;
    nodes = node.children || [];
  }

  return normalized;
}

// توافق مع الشكل القديم: category لوحدها (وممكن تكون "Frames" بحرف كبير).
function categoryPathFromLegacy(category) {
  const legacy = String(category || "").trim().toLowerCase();
  return legacy ? validateCategoryPath([legacy]) : null;
}

module.exports = {
  categoryTree,
  validateCategoryPath,
  categoryPathFromLegacy,
};
