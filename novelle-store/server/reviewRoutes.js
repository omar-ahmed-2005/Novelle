const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const router = express.Router();
const reviewsRef = db.collection("reviews");

// تقييمات منتج معتمدة - PUBLIC
router.get("/:productCode", async (req, res) => {
  try {
    const snap = await reviewsRef.where("productCode", "==", req.params.productCode).where("approved", "==", true).get();
    const reviews = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const average = reviews.length ? reviews.reduce((t, r) => t + Number(r.rating || 0), 0) / reviews.length : 0;
    return res.status(200).json({ success: true, count: reviews.length, average: Math.round(average * 10) / 10, reviews });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أجيب التقييمات." });
  }
});

// إضافة تقييم (بيستنى موافقة الأدمن) - PUBLIC
router.post("/", async (req, res) => {
  try {
    const productCode = String(req.body.productCode || "").trim();
    const name = String(req.body.name || "").trim().slice(0, 60);
    const comment = String(req.body.comment || "").trim().slice(0, 500);
    const rating = Number(req.body.rating);
    if (!productCode || !name || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "اكتب اسمك واختار التقييم بالنجوم." });
    }
    const product = await db.collection("products").doc(productCode).get();
    if (!product.exists) return res.status(404).json({ success: false, message: "المنتج مش موجود." });
    await reviewsRef.add({ productCode, name, comment, rating, approved: false, createdAt: new Date().toISOString() });
    return res.status(201).json({ success: true, message: "شكرًا! تقييمك هيظهر بعد مراجعته." });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أضيف التقييم." });
  }
});

// كل التقييمات - ADMIN
router.get("/admin/all", verifyAdmin, async (req, res) => {
  try {
    const snap = await reviewsRef.get();
    const reviews = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return res.status(200).json({ success: true, reviews });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أجيب التقييمات." });
  }
});

router.patch("/admin/:id/approve", verifyAdmin, async (req, res) => {
  try {
    await reviewsRef.doc(req.params.id).update({ approved: req.body.approved !== false });
    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أعدّل التقييم." });
  }
});

router.delete("/admin/:id", verifyAdmin, async (req, res) => {
  try {
    await reviewsRef.doc(req.params.id).delete();
    return res.status(200).json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أحذف التقييم." });
  }
});

module.exports = router;
