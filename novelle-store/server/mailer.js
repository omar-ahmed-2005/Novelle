// إرسال إيميلات المتجر (أكواد التحقق + العروض).
//
// الطريقة الأساسية: Brevo Transactional Email API (HTTP) — لأن الاستضافة
// المجانية (Render free) بتحجب/تعلّق اتصالات SMTP الصادرة، فالكود كان بياخد
// دقيقتين ومش بيوصل. متغيرات Brevo على Render:
//   BREVO_API_KEY  (مطلوب) مفتاح API من حساب Brevo
//   MAIL_FROM      (اختياري) إيميل المرسل المتحقق منه في Brevo
//                  (الافتراضي: SMTP_FROM ثم SMTP_USER)
//
// الاحتياطي: SMTP بنفس المتغيرات القديمة SMTP_HOST/PORT/USER/PASS/FROM،
// بس بمهلات قصيرة (10 ثواني) عشان أي طلب ما يعلّقش تاني.

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const BREVO_TIMEOUT_MS = 15000;
const SMTP_TIMEOUT_MS = 10000;

function senderEmail() {
  return process.env.MAIL_FROM || process.env.SMTP_FROM || process.env.SMTP_USER || "";
}

function brevoConfigured() {
  return Boolean(process.env.BREVO_API_KEY && senderEmail());
}

function smtpVarsConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

// الاسم القديم محفوظ عشان authRoutes وadmin بيستخدموه:
// معناه دلوقتي "الإيميل جاهز للإرسال" بأي طريقة.
function smtpConfigured() {
  return brevoConfigured() || smtpVarsConfigured();
}

async function sendViaBrevo({ to, subject, text, html }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);
  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: "NOVELLE", email: senderEmail() },
        to: [{ email: to }],
        subject,
        textContent: text || undefined,
        htmlContent: html || undefined,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      const err = new Error(
        `BREVO_SEND_FAILED_${response.status}${detail ? `: ${detail.slice(0, 300)}` : ""}`
      );
      err.code = "BREVO_SEND_FAILED";
      err.status = response.status;
      throw err;
    }
    return response.json().catch(() => ({}));
  } catch (error) {
    if (error.name === "AbortError") {
      const err = new Error("BREVO_TIMEOUT");
      err.code = "BREVO_TIMEOUT";
      throw err;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function sendViaSmtp({ to, subject, text, html }) {
  const nodemailer = require("nodemailer");
  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
  await transporter.sendMail({
    from: `NOVELLE <${senderEmail()}>`,
    to,
    subject,
    text,
    html,
  });
}

async function sendMail({ to, subject, text, html }) {
  if (brevoConfigured()) {
    return sendViaBrevo({ to, subject, text, html });
  }
  if (smtpVarsConfigured()) {
    return sendViaSmtp({ to, subject, text, html });
  }
  const err = new Error("SMTP_NOT_CONFIGURED");
  err.code = "SMTP_NOT_CONFIGURED";
  throw err;
}

module.exports = {
  smtpConfigured,
  mailConfigured: smtpConfigured,
  brevoConfigured,
  sendMail,
  _internals: { senderEmail, BREVO_ENDPOINT, BREVO_TIMEOUT_MS, SMTP_TIMEOUT_MS },
};
