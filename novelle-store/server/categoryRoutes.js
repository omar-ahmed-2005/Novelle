const express = require("express");
const router = express.Router();
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const { sanitizeCategoryTree, loadCategoryTree } = require("./categories");

// التصنيفات الحالية (للمتجر والداشبورد)
router.get("/", async (req, res) => {
  const tree = await loadCategoryTree(db);
  return res.json({ success: true, tree });
});

// حفظ شجرة تصنيفات جديدة من الداشبورد (أدمن بس)
router.put("/", verifyAdmin, async (req, res) => {
  try {
    const tree = sanitizeCategoryTree(req.body?.tree);
    if (!tree) {
      return res.status(400).json({ success: false, message: "فيه تصنيف ناقص اسم أو مكرر، راجع الشجرة وحاول تاني." });
    }
    await db.collection("storeConfig").doc("categories").set({ tree, updatedAt: new Date() });
    return res.json({ success: true, message: "التصنيفات اتحفظت.", tree });
  } catch (error) {
    console.error("Save categories error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

module.exports = router;
