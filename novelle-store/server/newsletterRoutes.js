const express = require("express");
const crypto = require("crypto");
const { db } = require("./firebaseAdmin");
const { createRateLimiter } = require("./rateLimit");

const router = express.Router();
const subscribersRef = db.collection("newsletterSubscribers");

const limiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: "محاولات كتير في وقت قصير، استنى شوية وجرّب تاني.",
});

// اشتراك "كن أول من يعرف": الإيميل بيتسجل مرة واحدة بس.
router.post("/", limiter, async (req, res) => {
  try {
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
      return res.status(400).json({
        success: false,
        message: "اكتب إيميل سليم.",
      });
    }
    const id = crypto.createHash("sha256").update(email).digest("hex");
    const ref = subscribersRef.doc(id);
    const snap = await ref.get();
    if (snap.exists) {
      return res.json({
        success: true,
        alreadySubscribed: true,
        message: "الإيميل ده مشترك أصلًا، هتوصلك العروض أول بأول.",
      });
    }
    await ref.set({ email, createdAt: new Date(), source: "newsletter" });
    return res.status(201).json({
      success: true,
      message: "تم الاشتراك! هتكون أول من يعرف جديد NOVELLE.",
    });
  } catch (error) {
    console.error("Newsletter error:", error);
    return res.status(500).json({
      success: false,
      message: "حصلت مشكلة، جرّب تاني كمان شوية.",
    });
  }
});

module.exports = router;
