// أكواد التحقق بالإيميل: تأكيد الحساب + نسيان الباسورد.
// الكود 6 أرقام، بيتبعت بالإيميل، وبيتخزن هاش بس في Firestore
// مع صلاحية 15 دقيقة وحد محاولات وكولداون إعادة إرسال.
const express = require("express");
const crypto = require("crypto");
const { db, auth } = require("./firebaseAdmin");
const { verifyCustomer } = require("./middleware/customerAuth");
const { createRateLimiter } = require("./rateLimit");
const { smtpConfigured, sendMail } = require("./mailer");
const {
  CODE_TTL_MS,
  generateCode,
  hashCode,
  isValidCodeFormat,
  checkCodeRecord,
  cooldownRemainingMs,
} = require("./otp");

const router = express.Router();
const codesRef = db.collection("authCodes");

const sendLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "طلبات أكواد كتير، استنى شوية وجرّب تاني.",
});
const verifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: "محاولات كتير، استنى شوية وجرّب تاني.",
});

const SMTP_ERROR = {
  success: false,
  code: "SMTP_NOT_CONFIGURED",
  message:
    "إرسال أكواد التحقق لسه مش متفعل من إدارة المتجر. تواصل معانا على واتساب وهنساعدك.",
};

function codeDocId(purpose, key) {
  return `${purpose}_${crypto.createHash("sha256").update(key).digest("hex")}`;
}

async function issueCode(purpose, key, email, subject, intro) {
  const ref = codesRef.doc(codeDocId(purpose, key));
  const snap = await ref.get();
  const existing = snap.exists ? snap.data() : null;
  const cooldown = cooldownRemainingMs(existing);
  if (cooldown > 0) {
    const err = new Error("COOLDOWN");
    err.retryAfterSeconds = Math.ceil(cooldown / 1000);
    throw err;
  }
  const code = generateCode();
  const now = Date.now();
  await ref.set({
    purpose,
    email: email.toLowerCase(),
    codeHash: hashCode(purpose, email, code),
    attempts: 0,
    lastSentAt: now,
    expiresAt: now + CODE_TTL_MS,
    createdAt: new Date(now).toISOString(),
  });
  try {
    await sendMail({
      to: email,
      subject,
      text: `${intro}\n\nكود التحقق: ${code}\n\nالكود صالح 15 دقيقة. لو مش انت اللي طلبته، تجاهل الإيميل ده.\nNOVELLE`,
      html: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.9;text-align:center">
        <h2>NOVELLE</h2><p>${intro}</p>
        <div style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#f6e8ea;border-radius:12px;padding:14px;margin:16px auto;max-width:280px">${code}</div>
        <p>الكود صالح 15 دقيقة. لو مش انت اللي طلبته، تجاهل الإيميل ده.</p></div>`,
    });
  } catch (error) {
    await ref.delete().catch(() => {});
    throw error;
  }
}

async function consumeCode(purpose, key, email, code) {
  const ref = codesRef.doc(codeDocId(purpose, key));
  const snap = await ref.get();
  const record = snap.exists ? snap.data() : null;
  const result = checkCodeRecord(record, purpose, email, code);
  if (!result.ok) {
    if (record && result.reason === "wrong_code") {
      await ref.update({ attempts: Number(record.attempts || 0) + 1 }).catch(() => {});
    }
    if (record && (result.reason === "expired" || result.reason === "too_many_attempts")) {
      await ref.delete().catch(() => {});
    }
    return result;
  }
  await ref.delete();
  return result;
}

const CODE_ERROR_MESSAGES = {
  not_found: "مفيش كود فعال للإيميل ده، اطلب كود جديد.",
  expired: "الكود انتهت صلاحيته، اطلب كود جديد.",
  wrong_code: "الكود غلط، اتأكد منه وجرّب تاني.",
  too_many_attempts: "محاولات غلط كتير، اطلب كود جديد.",
};

// 1) إرسال كود تأكيد الإيميل (لازم يكون مسجل دخول)
router.post("/send-verification-code", sendLimiter, verifyCustomer, async (req, res) => {
  try {
    const { uid, email, email_verified } = req.customer;
    if (!email) return res.status(400).json({ success: false, message: "الحساب ده معندوش إيميل." });
    if (email_verified) {
      return res.json({ success: true, alreadyVerified: true, message: "إيميلك متأكد أصلًا ✅" });
    }
    if (!smtpConfigured()) return res.status(503).json(SMTP_ERROR);
    await issueCode(
      "verify",
      uid,
      email,
      "كود تأكيد حسابك في NOVELLE",
      "أهلًا بيك في NOVELLE! ده كود تأكيد إيميلك عشان تفعّل حسابك:"
    );
    return res.json({ success: true, message: "بعتنا كود التحقق على إيميلك، شوف الإنبوكس والسبام." });
  } catch (error) {
    if (error.message === "COOLDOWN") {
      return res.status(429).json({
        success: false,
        code: "COOLDOWN",
        retryAfterSeconds: error.retryAfterSeconds,
        message: `استنى ${error.retryAfterSeconds} ثانية قبل ما تطلب كود جديد.`,
      });
    }
    console.error("Send verification code error:", error.code || error.message);
    return res.status(500).json({ success: false, message: "معرفناش نبعت الكود، جرّب تاني كمان شوية." });
  }
});

// 2) تأكيد الإيميل بالكود
router.post("/verify-email-code", verifyLimiter, verifyCustomer, async (req, res) => {
  try {
    const { uid, email, email_verified } = req.customer;
    if (email_verified) return res.json({ success: true, alreadyVerified: true, message: "إيميلك متأكد أصلًا ✅" });
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!isValidCodeFormat(code)) {
      return res.status(400).json({ success: false, message: "الكود لازم يكون 6 أرقام." });
    }
    const result = await consumeCode("verify", uid, email, code);
    if (!result.ok) {
      return res.status(400).json({ success: false, code: result.reason, message: CODE_ERROR_MESSAGES[result.reason] });
    }
    await auth.updateUser(uid, { emailVerified: true });
    await db.collection("users").doc(uid).set({ emailVerified: true }, { merge: true }).catch(() => {});
    return res.json({ success: true, message: "تم تأكيد إيميلك ✅ حسابك بقى مفعّل." });
  } catch (error) {
    console.error("Verify email code error:", error.code || error.message);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// 3) نسيت الباسورد: إرسال كود (رد عام دايمًا، من غير ما نكشف الحساب موجود ولا لأ)
router.post("/forgot-password", sendLimiter, async (req, res) => {
  const generic = {
    success: true,
    message: "لو الإيميل ده مسجل عندنا، هيوصلك كود تغيير الباسورد خلال دقايق. شوف الإنبوكس والسبام.",
  };
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "اكتب إيميل سليم." });
    }
    if (!smtpConfigured()) return res.status(503).json(SMTP_ERROR);
    let user = null;
    try {
      user = await auth.getUserByEmail(email);
    } catch {
      user = null; // مش موجود: نفس الرد العام
    }
    if (user && !user.disabled) {
      await issueCode(
        "reset",
        email,
        email,
        "كود تغيير الباسورد في NOVELLE",
        "طلبت تغيير الباسورد؟ ده كود التحقق:"
      ).catch((error) => {
        if (error.message !== "COOLDOWN") throw error;
      });
    }
    return res.json(generic);
  } catch (error) {
    console.error("Forgot password error:", error.code || error.message);
    return res.json(generic);
  }
});

// 4) تغيير الباسورد بالكود
router.post("/reset-password", verifyLimiter, async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isValidCodeFormat(code)) {
      return res.status(400).json({ success: false, message: "اتأكد من الإيميل والكود (6 أرقام)." });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "الباسورد الجديد لازم 6 حروف أو أرقام على الأقل." });
    }
    const result = await consumeCode("reset", email, email, code);
    if (!result.ok) {
      return res.status(400).json({ success: false, code: result.reason, message: CODE_ERROR_MESSAGES[result.reason] });
    }
    let user;
    try {
      user = await auth.getUserByEmail(email);
    } catch {
      return res.status(400).json({ success: false, message: CODE_ERROR_MESSAGES.not_found });
    }
    await auth.updateUser(user.uid, { password: newPassword });
    await auth.revokeRefreshTokens(user.uid);
    return res.json({ success: true, message: "اتغير الباسورد ✅ سجل دخول بالباسورد الجديد." });
  } catch (error) {
    console.error("Reset password error:", error.code || error.message);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

module.exports = router;
