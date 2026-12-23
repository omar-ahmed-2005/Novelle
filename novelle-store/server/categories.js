// شجرة تصنيفات المتجر الافتراضية + التحقق منها.
// من v12 التصنيفات بتتعدل من الداشبورد وبتتخزن في Firestore
// (storeConfig/categories)، والافتراضي ده بيستخدم لو مفيش نسخة محفوظة.

const categoryTree = [
  { id: "frames", ar: "براويز", en: "Frames", children: [
    { id: "players", ar: "لاعبين", en: "Players" },
    { id: "anime", ar: "أنمي", en: "Anime" },
    { id: "nature", ar: "طبيعة", en: "Nature" },
    { id: "religious", ar: "ديني", en: "Religious", children: [
      { id: "quran", ar: "قرآن", en: "Quran" },
      { id: "bible", ar: "إنجيل", en: "Bible" },
    ]},
  ]},
  { id: "medallions", ar: "ميداليات", en: "Medallions" },
  { id: "mugs", ar: "مجّات", en: "Mugs" },
  { id: "accessories", ar: "إكسسوارات", en: "Accessories" },
  { id: "gifts", ar: "هدايا", en: "Gifts" },
];

const SLUG = /^[a-z0-9][a-z0-9-]{0,40}$/;

// ينضف شجرة جاية من الداشبورد ويرجعها أو null لو فيها مشكلة.
function sanitizeCategoryTree(tree) {
  if (!Array.isArray(tree) || tree.length === 0 || tree.length > 30) return null;
  const cleanLevel = (nodes, depth) => {
    if (depth > 4 || !Array.isArray(nodes) || nodes.length > 30) return null;
    const seen = new Set();
    const out = [];
    for (const node of nodes) {
      const id = String(node?.id || "").trim().toLowerCase();
      const ar = String(node?.ar || "").trim().slice(0, 60);
      const en = String(node?.en || "").trim().slice(0, 60);
      if (!SLUG.test(id) || seen.has(id) || !ar) return null;
      seen.add(id);
      const clean = { id, ar, en: en || ar };
      if (node.showOnHome === true) {
        clean.showOnHome = true;
        clean.homeOrder = Math.min(999, Math.max(0, parseInt(node.homeOrder, 10) || 0));
        clean.homeCount = Math.min(24, Math.max(1, parseInt(node.homeCount, 10) || 4));
      }
      if (Array.isArray(node.children) && node.children.length) {
        const children = cleanLevel(node.children, depth + 1);
        if (!children) return null;
        clean.children = children;
      }
      out.push(clean);
    }
    return out;
  };
  return cleanLevel(tree, 1);
}

function validateCategoryPath(path, tree = categoryTree) {
  if (!Array.isArray(path) || path.length === 0 || path.length > 4) return null;
  const normalized = path.map((item) => String(item || "").trim().toLowerCase());
  let nodes = tree;
  for (const segment of normalized) {
    const node = nodes.find((item) => item.id === segment);
    if (!node) return null;
    nodes = node.children || [];
  }
  return normalized;
}

function categoryPathFromLegacy(category, tree = categoryTree) {
  const legacy = String(category || "").trim().toLowerCase();
  return legacy ? validateCategoryPath([legacy], tree) : null;
}

async function loadCategoryTree(db) {
  try {
    const snap = await db.collection("storeConfig").doc("categories").get();
    const tree = snap.exists ? sanitizeCategoryTree(snap.data()?.tree) : null;
    return tree || categoryTree;
  } catch {
    return categoryTree;
  }
}

module.exports = { categoryTree, sanitizeCategoryTree, validateCategoryPath, categoryPathFromLegacy, loadCategoryTree };
