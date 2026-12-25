// منطق أكواد التحقق (OTP) — دوال نقية قابلة للاختبار.
// الكود نفسه عمره ما بيتخزن صريح: بيتخزن الهاش بس، ومرتبط بالغرض والإيميل.
const crypto = require("crypto");

const CODE_TTL_MS = 15 * 60 * 1000; // 15 دقيقة
const RESEND_COOLDOWN_MS = 60 * 1000; // دقيقة بين كل إرسال والتاني
const MAX_ATTEMPTS = 5;

function generateCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, "0");
}

function hashCode(purpose, email, code) {
  return crypto
    .createHash("sha256")
    .update(`${purpose}:${String(email).toLowerCase()}:${code}`)
    .digest("hex");
}

function isValidCodeFormat(code) {
  return typeof code === "string" && /^\d{6}$/.test(code.trim());
}

// فحص سجل كود متخزن: بيرجع { ok } أو { ok:false, reason }
function checkCodeRecord(record, purpose, email, code, now = Date.now()) {
  if (!record || !record.codeHash) return { ok: false, reason: "not_found" };
  if (Number(record.attempts || 0) >= MAX_ATTEMPTS) return { ok: false, reason: "too_many_attempts" };
  if (!record.expiresAt || now > Number(record.expiresAt)) return { ok: false, reason: "expired" };
  const expected = Buffer.from(record.codeHash, "hex");
  const actual = Buffer.from(hashCode(purpose, email, String(code).trim()), "hex");
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return { ok: false, reason: "wrong_code" };
  }
  return { ok: true };
}

function cooldownRemainingMs(record, now = Date.now()) {
  if (!record?.lastSentAt) return 0;
  return Math.max(0, RESEND_COOLDOWN_MS - (now - Number(record.lastSentAt)));
}

module.exports = {
  CODE_TTL_MS,
  RESEND_COOLDOWN_MS,
  MAX_ATTEMPTS,
  generateCode,
  hashCode,
  isValidCodeFormat,
  checkCodeRecord,
  cooldownRemainingMs,
};
