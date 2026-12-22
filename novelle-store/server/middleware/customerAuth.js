const { auth } = require("../firebaseAdmin");

// التحقق من توكن العميل (Firebase Auth). الباسورد نفسه عمره ما بيعدي
// على السيرفر بتاعنا ولا بيتخزن عندنا — Firebase هو المسؤول عنه.
async function decodeCustomer(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.split(" ")[1];
  if (!token) return null;
  return auth.verifyIdToken(token, true);
}

const verifyCustomer = async (req, res, next) => {
  try {
    const decoded = await decodeCustomer(req);
    if (!decoded) {
      return res.status(401).json({
        success: false,
        message: "لازم تسجل دخول الأول.",
      });
    }
    req.customer = decoded;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "الجلسة خلصت، سجل دخول تاني.",
    });
  }
};

// للطلبات: العميل المسجل بيتربط طلبه بحسابه، والزائر يقدر يطلب عادي.
const optionalCustomer = async (req, res, next) => {
  try {
    req.customer = await decodeCustomer(req);
  } catch {
    req.customer = null;
  }
  return next();
};

module.exports = { verifyCustomer, optionalCustomer };
