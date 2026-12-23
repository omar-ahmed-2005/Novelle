const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const router = express.Router();
const ref = () => db.collection("storeConfig").doc("site");

router.get("/", async (req, res) => {
  try {
    const snap = await ref().get();
    return res.status(200).json({ success: true, site: snap.exists ? snap.data() : null });
  } catch { return res.status(200).json({ success: true, site: null }); }
});

router.put("/", verifyAdmin, async (req, res) => {
  try {
    const b = req.body || {};
    const text = (v, max) => String(v || "").slice(0, max);
    const site = {
      announcementEnabled: b.announcementEnabled === true,
      announcementAr: text(b.announcementAr, 200),
      announcementEn: text(b.announcementEn, 200),
      shippingTextAr: text(b.shippingTextAr, 4000),
      returnsTextAr: text(b.returnsTextAr, 4000),
      faqTextAr: text(b.faqTextAr, 4000),
      updatedAt: new Date().toISOString(),
    };
    await ref().set(site);
    return res.status(200).json({ success: true, site });
  } catch (error) {
    return res.status(500).json({ success: false, message: "معرفتش أحفظ الإعدادات." });
  }
});
module.exports = router;
