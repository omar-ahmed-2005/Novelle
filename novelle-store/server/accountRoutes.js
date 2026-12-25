const express = require("express");
const { db, auth } = require("./firebaseAdmin");
const { verifyCustomer } = require("./middleware/customerAuth");

const router = express.Router();
const usersRef = db.collection("users");
const ordersRef = db.collection("orders");

const clean = (value, max = 200) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

function publicProfile(uid, data) {
  if (!data) return null;
  const toIso = (v) =>
    v?.toDate ? v.toDate().toISOString() : v ? new Date(v).toISOString() : null;
  return {
    uid,
    name: data.name || "",
    email: data.email || "",
    phone: data.phone || "",
    governorate: data.governorate || "",
    address: data.address || "",
    photo: data.photo || "",
    banned: data.banned === true,
    createdAt: toIso(data.createdAt),
    lastLoginAt: toIso(data.lastLoginAt),
  };
}

// إنشاء/تحديث بروفايل العميل بعد التسجيل أو الدخول.
// الاسم بيتثبت من أول مرة ومبيتغيرش بعد كده.
router.post("/sync", verifyCustomer, async (req, res) => {
  try {
    const { uid, email, admin } = req.customer;
    if (admin === true) {
      return res.json({ success: true, profile: null, isAdmin: true });
    }
    const ref = usersRef.doc(uid);
    const snap = await ref.get();
    const now = new Date();
    const incoming = {
      phone: clean(req.body?.phone, 20),
      governorate: clean(req.body?.governorate, 60),
      address: clean(req.body?.address, 300),
    };
    if (!snap.exists) {
      const profile = {
        name: clean(req.body?.name, 80) || clean(req.customer.name, 80),
        email: email || clean(req.body?.email, 120),
        ...incoming,
        photo: clean(req.body?.photo, 500),
        banned: false,
        createdAt: now,
        lastLoginAt: now,
      };
      await ref.set(profile);
      return res.status(201).json({
        success: true,
        profile: publicProfile(uid, profile),
      });
    }
    const existing = snap.data();
    if (existing.banned === true) {
      return res.status(403).json({
        success: false,
        message: "الحساب ده موقوف، تواصل مع المتجر.",
      });
    }
    const updates = { lastLoginAt: now, email: email || existing.email || "" };
    for (const [key, value] of Object.entries(incoming)) {
      if (value) updates[key] = value;
    }
    const incomingPhoto = clean(req.body?.photo, 500);
    if (incomingPhoto && !existing.photo) updates.photo = incomingPhoto;
    await ref.update(updates);
    return res.json({
      success: true,
      profile: publicProfile(uid, { ...existing, ...updates }),
    });
  } catch (error) {
    console.error("Account sync error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

router.get("/me", verifyCustomer, async (req, res) => {
  try {
    const snap = await usersRef.doc(req.customer.uid).get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: "البروفايل مش موجود." });
    }
    return res.json({
      success: true,
      profile: publicProfile(req.customer.uid, snap.data()),
    });
  } catch (error) {
    console.error("Get profile error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// تعديل بيانات البروفايل — الاسم والإيميل ثابتين.
router.patch("/me", verifyCustomer, async (req, res) => {
  try {
    const ref = usersRef.doc(req.customer.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: "البروفايل مش موجود." });
    }
    const updates = {};
    if (req.body?.phone !== undefined) {
      const phone = clean(req.body.phone, 20);
      if (phone && !/^01\d{9}$/.test(phone)) {
        return res.status(400).json({ success: false, message: "رقم الموبايل مش سليم." });
      }
      updates.phone = phone;
    }
    if (req.body?.governorate !== undefined) {
      updates.governorate = clean(req.body.governorate, 60);
    }
    if (req.body?.address !== undefined) {
      updates.address = clean(req.body.address, 300);
    }
    if (req.body?.photo !== undefined) {
      const photo = typeof req.body.photo === "string" ? req.body.photo : "";
      if (photo && !photo.startsWith("data:image/")) {
        return res.status(400).json({ success: false, message: "الصورة مش سليمة." });
      }
      if (photo.length > 700000) {
        return res.status(400).json({ success: false, message: "الصورة كبيرة أوي، اختار صورة أصغر." });
      }
      updates.photo = photo;
    }
    updates.updatedAt = new Date();
    await ref.update(updates);
    const fresh = await ref.get();
    return res.json({
      success: true,
      profile: publicProfile(req.customer.uid, fresh.data()),
    });
  } catch (error) {
    console.error("Update profile error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// طلبات العميل نفسه من ساعة ما فتح الحساب.
router.get("/orders", verifyCustomer, async (req, res) => {
  try {
    const snap = await ordersRef
      .where("customerUid", "==", req.customer.uid)
      .get();
    const toIso = (v) =>
      v?.toDate ? v.toDate().toISOString() : v ? new Date(v).toISOString() : null;
    const orders = snap.docs
      .map((doc) => {
        const o = doc.data();
        return {
          id: doc.id,
          items: o.items || [],
          subtotal: o.subtotal,
          couponDiscount: o.couponDiscount || 0,
          shippingCost: o.shippingCost,
          deliveryDays: o.deliveryDays,
          total: o.total,
          depositAmount: o.depositAmount,
          remainingAmount: o.remainingAmount,
          depositStatus: o.depositStatus,
          status: o.status || "pending",
          createdAt: toIso(o.createdAt),
          updatedAt: toIso(o.updatedAt),
        };
      })
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return res.json({ success: true, count: orders.length, orders });
  } catch (error) {
    console.error("Account orders error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// حذف الحساب نهائيًا: البروفايل + حساب Firebase نفسه.
router.delete("/me", verifyCustomer, async (req, res) => {
  try {
    await usersRef.doc(req.customer.uid).delete();
    await auth.deleteUser(req.customer.uid);
    return res.json({ success: true, message: "الحساب اتحذف." });
  } catch (error) {
    console.error("Delete account error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

module.exports = router;
