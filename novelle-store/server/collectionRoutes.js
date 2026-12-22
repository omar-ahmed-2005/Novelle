const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const { hasSizes } = require("./sizes");

const router = express.Router();
const collectionsRef = db.collection("collections");
const productsRef = db.collection("products");

const clean = (v, max = 300) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

async function enrich(collection) {
  const products = [];
  let originalTotal = 0;
  for (const code of collection.productCodes || []) {
    const doc = await productsRef.doc(code).get();
    if (!doc.exists) continue;
    const p = doc.data();
    const price = Number(p.price || 0);
    const discount = Number(p.discount || 0);
    const finalPrice = Number((price * (1 - discount / 100)).toFixed(2));
    originalTotal += finalPrice;
    products.push({
      productCode: code,
      name: p.name || "",
      nameAr: p.nameAr || "",
      image: p.image || "",
      price: finalPrice,
      oldPrice: discount > 0 ? price : null,
      stock: Number(p.stock || 0),
      active: p.active === true,
    });
  }
  const bundlePrice = Number(collection.bundlePrice || 0);
  const availableStock = products.length
    ? Math.min(...products.map((p) => p.stock))
    : 0;
  return {
    ...collection,
    products,
    originalTotal: Number(originalTotal.toFixed(2)),
    savings: Number(Math.max(0, originalTotal - bundlePrice).toFixed(2)),
    availableStock,
  };
}

// المجموعات المتاحة للعملاء
router.get("/", async (req, res) => {
  try {
    const snap = await collectionsRef.where("active", "==", true).get();
    const collections = await Promise.all(
      snap.docs.map((doc) => enrich({ id: doc.id, ...doc.data() }))
    );
    return res.json({ success: true, count: collections.length, collections });
  } catch (error) {
    console.error("Get collections error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// كل المجموعات للأدمن
router.get("/admin/all", verifyAdmin, async (req, res) => {
  try {
    const snap = await collectionsRef.get();
    const collections = await Promise.all(
      snap.docs.map((doc) => enrich({ id: doc.id, ...doc.data() }))
    );
    return res.json({ success: true, count: collections.length, collections });
  } catch (error) {
    console.error("Admin collections error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

async function validateCollectionBody(body) {
  const nameAr = clean(body?.nameAr, 100);
  const name = clean(body?.name, 100);
  if (!nameAr && !name) return { error: "اكتب اسم المجموعة." };
  const bundlePrice = Number(body?.bundlePrice);
  if (!Number.isFinite(bundlePrice) || bundlePrice <= 0) {
    return { error: "سعر المجموعة مش سليم." };
  }
  let codes = body?.productCodes;
  if (typeof codes === "string") {
    codes = codes.split(/[,\s]+/).filter(Boolean);
  }
  if (!Array.isArray(codes)) return { error: "اختار منتجات المجموعة." };
  codes = [...new Set(codes.map((c) => clean(c, 20).toUpperCase()))];
  if (codes.length < 2) {
    return { error: "المجموعة لازم يكون فيها منتجين على الأقل." };
  }
  if (codes.length > 10) return { error: "أقصى عدد منتجات في المجموعة 10." };
  for (const code of codes) {
    if (!/^NVL-\d{4}$/.test(code)) {
      return { error: `كود المنتج ${code} مش سليم.` };
    }
    const doc = await productsRef.doc(code).get();
    if (!doc.exists) return { error: `المنتج ${code} مش موجود.` };
    if (hasSizes(doc.data())) {
      return {
        error: `المنتج ${code} له مقاسات، والمجموعات دلوقتي للمنتجات من غير مقاسات بس.`,
      };
    }
  }
  const image = typeof body?.image === "string" ? body.image : "";
  if (image.length > 700000) return { error: "الصورة كبيرة أوي." };
  return {
    data: {
      nameAr,
      name,
      descriptionAr: clean(body?.descriptionAr, 600),
      description: clean(body?.description, 600),
      image,
      productCodes: codes,
      bundlePrice,
      active: body?.active === true,
    },
  };
}

router.post("/", verifyAdmin, async (req, res) => {
  try {
    const { data, error } = await validateCollectionBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const now = new Date();
    const ref = await collectionsRef.add({ ...data, createdAt: now, updatedAt: now });
    return res.status(201).json({
      success: true,
      collection: await enrich({ id: ref.id, ...data }),
    });
  } catch (error) {
    console.error("Create collection error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

router.patch("/:id", verifyAdmin, async (req, res) => {
  try {
    const ref = collectionsRef.doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: "المجموعة مش موجودة." });
    }
    const merged = { ...snap.data(), ...req.body };
    const { data, error } = await validateCollectionBody(merged);
    if (error) return res.status(400).json({ success: false, message: error });
    await ref.update({ ...data, updatedAt: new Date() });
    return res.json({
      success: true,
      collection: await enrich({ id: ref.id, ...data }),
    });
  } catch (error) {
    console.error("Update collection error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

router.delete("/:id", verifyAdmin, async (req, res) => {
  try {
    const ref = collectionsRef.doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: "المجموعة مش موجودة." });
    }
    await ref.delete();
    return res.json({ success: true, message: "المجموعة اتحذفت." });
  } catch (error) {
    console.error("Delete collection error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

module.exports = router;
