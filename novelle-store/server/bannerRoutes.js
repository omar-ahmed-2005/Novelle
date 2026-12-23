const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const router = express.Router();
const ref = () => db.collection("storeConfig").doc("banner");

// بانر الصفحة الرئيسية - PUBLIC
router.get("/", async (req, res) => {
  try {
    const snap = await ref().get();
    return res.status(200).json({ success: true, banner: snap.exists ? snap.data() : null });
  } catch (error) {
    return res.status(200).json({ success: true, banner: null });
  }
});

// حفظ البانر - ADMIN
router.put("/", verifyAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const banner = {
      enabled: b.enabled === true,
      titleAr: String(b.titleAr || "").slice(0, 120),
      titleEn: String(b.titleEn || "").slice(0, 120),
      textAr: String(b.textAr || "").slice(0, 300),
      textEn: String(b.textEn || "").slice(0, 300),
      buttonAr: String(b.buttonAr || "").slice(0, 40),
      buttonEn: String(b.buttonEn || "").slice(0, 40),
      link: String(b.link || "/shop").slice(0, 300),
      image: typeof b.image === "string" ? b.image.slice(0, 1500000) : "",
      offerEnabled: b.offerEnabled === true,
      offerTextAr: String(b.offerTextAr || "").slice(0, 160),
      offerTextEn: String(b.offerTextEn || "").slice(0, 160),
      offerEndsAt: b.offerEndsAt ? String(b.offerEndsAt).slice(0, 40) : "",
      updatedAt: new Date().toISOString(),
    };
    await ref().set(banner);
    return res.status(200).json({ success: true, banner });
  } catch (error) {
    console.error("Save Banner Error:", error);
    return res.status(500).json({ success: false, message: "معرفتش أحفظ البانر." });
  }
});

module.exports = router;
