// رابط الـ API من متغير البيئة VITE_API_URL (بيتظبط على Vercel).
// محليًا من غير ما تظبطه هيشتغل على السيرفر المحلي زي ما كان.
const rawApiUrl = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const API_BASE = rawApiUrl.replace(/\/+$/, "");
