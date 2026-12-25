const express = require("express");
const { db, auth } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const { applyStockDelta } = require("./sizes");

const router = express.Router();

// GET ALL ORDERS
router.get("/orders", verifyAdmin, async (req, res) => {
  try {
    const snapshot = await db
      .collection("orders")
      .orderBy("createdAt", "desc")
      .get();

    const orders = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get Orders Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve orders",
    });
  }
});


// حذف طلب نهائيًا - ADMIN (بيتمسح من قاعدة البيانات خالص)
router.delete("/orders/:id", verifyAdmin, async (req, res) => {
  try {
    await db.collection("orders").doc(req.params.id).delete();
    return res.status(200).json({ success: true, message: "اتحذف الطلب نهائيًا." });
  } catch (error) {
    console.error("Delete Order Error:", error);
    return res.status(500).json({ success: false, message: "معرفتش أحذف الطلب." });
  }
});

// UPDATE ORDER STATUS
// الإلغاء بيرجّع المخزون واستخدام الكوبون مرة واحدة بس (أعلام على الطلب)،
// والرجوع من الإلغاء بيحجز المخزون من جديد لو متاح — كله في transaction.
router.patch("/orders/:id/status", verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    const orderRef = db.collection("orders").doc(req.params.id);
    const now = new Date();

    await db.runTransaction(async (transaction) => {
      const orderDoc = await transaction.get(orderRef);

      if (!orderDoc.exists) {
        const error = new Error("ORDER_NOT_FOUND");
        error.code = "ORDER_NOT_FOUND";
        throw error;
      }

      const order = orderDoc.data();
      const previousStatus = order.status;
      const items = Array.isArray(order.items) ? order.items : [];

      const cancelling =
        status === "cancelled" && previousStatus !== "cancelled";
      const uncancelling =
        status !== "cancelled" && previousStatus === "cancelled";

      // طلبات قديمة قبل نظام المخزون مفيهاش stockReserved،
      // فمش بنرجّعلها حاجة عشان المخزون ما يزيدش بالغلط.
      const shouldRestoreStock =
        cancelling && order.stockReserved === true && !order.stockRestored;
      const shouldReserveStock =
        uncancelling && order.stockReserved === true && order.stockRestored;

      const couponCode = order.coupon?.code || null;
      const shouldRestoreCoupon =
        cancelling &&
        couponCode &&
        order.couponUsageCounted === true &&
        !order.couponUsageRestored;
      const shouldRecountCoupon =
        uncancelling &&
        couponCode &&
        order.couponUsageCounted === true &&
        order.couponUsageRestored;

      // --- قراءات: كل منتج مرة واحدة، والسطور متجمعة حسب المنتج
      // (الطلب ممكن يكون فيه كذا مقاس من نفس المنتج) ---
      const linesByProduct = new Map();
      if (shouldRestoreStock || shouldReserveStock) {
        for (const item of items) {
          // برواز مخصص: مفيش مخزون أصلًا، فمفيش حاجة ترجع
          if (item.type === "custom-frame") continue;
          // سطر مجموعة: المخزون بيرجع لكل منتج جواها
          if (item.type === "collection" && Array.isArray(item.includedProductCodes)) {
            for (const code of item.includedProductCodes) {
              if (!linesByProduct.has(code)) linesByProduct.set(code, []);
              linesByProduct.get(code).push({
                sizeId: null,
                quantity: Number(item.quantity || 0),
              });
            }
            continue;
          }
          const code = item.productCode || item.id;
          if (!code) continue;
          if (!linesByProduct.has(code)) linesByProduct.set(code, []);
          linesByProduct.get(code).push({
            sizeId: item.sizeId || null,
            quantity: Number(item.quantity || 0),
          });
        }
      }

      const productDocsByCode = new Map();
      for (const code of linesByProduct.keys()) {
        const doc = await transaction.get(
          db.collection("products").doc(code)
        );
        productDocsByCode.set(code, doc);
      }

      let couponDoc = null;
      if (shouldRestoreCoupon || shouldRecountCoupon) {
        couponDoc = await transaction.get(
          db.collection("coupons").doc(couponCode)
        );
      }

      // --- حساب حالة المخزون الجديدة لكل منتج (شاملة المقاسات) ---
      // الإرجاع +1 والرجوع من الإلغاء -1، وapplyStockDelta بيفحص
      // إن مخزون كل مقاس مكفي قبل ما نكتب أي حاجة.
      const stockUpdates = [];

      if (shouldRestoreStock || shouldReserveStock) {
        const deltaSign = shouldRestoreStock ? 1 : -1;

        for (const [code, lines] of linesByProduct) {
          const doc = productDocsByCode.get(code);

          if (!doc.exists) {
            if (shouldReserveStock) {
              const error = new Error(
                "المخزون مش مكفي عشان الطلب يرجع من الإلغاء."
              );
              error.code = "INSUFFICIENT_STOCK";
              throw error;
            }
            continue;
          }

          const result = applyStockDelta(doc.data(), lines, deltaSign);

          if (!result.ok) {
            const error = new Error(
              "المخزون مش مكفي عشان الطلب يرجع من الإلغاء."
            );
            error.code = "INSUFFICIENT_STOCK";
            throw error;
          }

          const productUpdate = {
            stock: result.stock,
            updatedAt: now.toISOString(),
          };
          if (result.sizes) productUpdate.sizes = result.sizes;

          stockUpdates.push({ ref: doc.ref, productUpdate });
        }
      }

      // --- كتابات ---
      for (const { ref, productUpdate } of stockUpdates) {
        transaction.update(ref, productUpdate);
      }

      if (couponDoc && couponDoc.exists) {
        const usageCount = Number(couponDoc.data().usageCount || 0);
        transaction.update(couponDoc.ref, {
          usageCount: shouldRestoreCoupon
            ? Math.max(0, usageCount - 1)
            : usageCount + 1,
        });
      }

      const updates = { status, updatedAt: now };
      if (shouldRestoreStock) updates.stockRestored = true;
      if (shouldReserveStock) updates.stockRestored = false;
      if (shouldRestoreCoupon) updates.couponUsageRestored = true;
      if (shouldRecountCoupon) updates.couponUsageRestored = false;
      if (cancelling) updates.cancelledAt = now;

      transaction.update(orderRef, updates);
    });

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
    });
  } catch (error) {
    if (error.code === "ORDER_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }
    if (error.code === "INSUFFICIENT_STOCK") {
      return res.status(409).json({
        success: false,
        code: "INSUFFICIENT_STOCK",
        message: error.message,
      });
    }
    console.error("Update Order Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update order status",
    });
  }
});

// UPDATE DEPOSIT STATUS
router.patch("/orders/:id/deposit", verifyAdmin, async (req, res) => {
  try {
    const { depositStatus } = req.body;

    const allowedDepositStatuses = [
      "awaiting_confirmation",
      "paid",
    ];

    if (!allowedDepositStatuses.includes(depositStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid deposit status",
      });
    }

    const orderRef = db.collection("orders").doc(req.params.id);
    const order = await orderRef.get();

    if (!order.exists) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    await orderRef.update({
      depositStatus,
      depositConfirmedAt:
        depositStatus === "paid" ? new Date() : null,
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Deposit status updated successfully",
    });
  } catch (error) {
    console.error("Update Deposit Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update deposit status",
    });
  }
});

// =========================
// الحسابات المسجلة + النشرة + إرسال العروض
// ملحوظة أمان: الباسوردات مش بتتخزن ولا بتظهر هنا أبدًا،
// Firebase Auth هو اللي ماسكها مشفرة. الأدمن يقدر يوقف/يحذف الحساب بس.
// =========================

const toIsoDate = (v) =>
  v?.toDate ? v.toDate().toISOString() : v ? new Date(v).toISOString() : null;

router.get("/accounts", verifyAdmin, async (req, res) => {
  try {
    const [usersSnap, subsSnap, ordersSnap] = await Promise.all([
      db.collection("users").get(),
      db.collection("newsletterSubscribers").get(),
      db.collection("orders").get(),
    ]);
    const orderCounts = new Map();
    for (const doc of ordersSnap.docs) {
      const uid = doc.data().customerUid;
      if (uid) orderCounts.set(uid, (orderCounts.get(uid) || 0) + 1);
    }
    const accounts = usersSnap.docs.map((doc) => {
      const u = doc.data();
      return {
        uid: doc.id,
        name: u.name || "",
        email: u.email || "",
        phone: u.phone || "",
        governorate: u.governorate || "",
        address: u.address || "",
        photo: u.photo || "",
        banned: u.banned === true,
        createdAt: toIsoDate(u.createdAt),
        lastLoginAt: toIsoDate(u.lastLoginAt),
        ordersCount: orderCounts.get(doc.id) || 0,
      };
    });
    accounts.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const subscribers = subsSnap.docs.map((doc) => ({
      email: doc.data().email || "",
      createdAt: toIsoDate(doc.data().createdAt),
    }));
    return res.json({
      success: true,
      accounts,
      subscribers,
      counts: { accounts: accounts.length, subscribers: subscribers.length },
    });
  } catch (error) {
    console.error("Admin accounts error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// إيقاف/إلغاء إيقاف حساب (بان)
router.patch("/accounts/:uid/ban", verifyAdmin, async (req, res) => {
  try {
    const banned = req.body?.banned === true;
    const ref = db.collection("users").doc(req.params.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return res.status(404).json({ success: false, message: "الحساب مش موجود." });
    }
    await auth.updateUser(req.params.uid, { disabled: banned });
    if (banned) await auth.revokeRefreshTokens(req.params.uid);
    await ref.update({ banned, updatedAt: new Date() });
    return res.json({
      success: true,
      message: banned ? "الحساب اتوقف." : "الإيقاف اتشال.",
    });
  } catch (error) {
    console.error("Ban account error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// حذف حساب نهائيًا
router.delete("/accounts/:uid", verifyAdmin, async (req, res) => {
  try {
    await db.collection("users").doc(req.params.uid).delete();
    try {
      await auth.deleteUser(req.params.uid);
    } catch (e) {
      if (e.code !== "auth/user-not-found") throw e;
    }
    return res.json({ success: true, message: "الحساب اتحذف نهائيًا." });
  } catch (error) {
    console.error("Admin delete account error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// =========================
// إدارة الأدمنز من الداشبورد (v9)
// أدمن حالي بس يقدر يضيف/يشيل أدمن، ومحدش يقدر يشيل نفسه.
// =========================

const SUPER_ADMIN_EMAIL = (process.env.SUPER_ADMIN_EMAIL || "omarabonaqa1@gmail.com").toLowerCase();

router.get("/admins", verifyAdmin, async (req, res) => {
  try {
    const admins = [];
    let pageToken;
    do {
      const result = await auth.listUsers(1000, pageToken);
      for (const user of result.users) {
        if (user.customClaims?.admin === true) {
          admins.push({
            uid: user.uid,
            email: user.email || "",
            name: user.displayName || "",
            disabled: user.disabled === true,
            createdAt: user.metadata?.creationTime || null,
            lastSignInAt: user.metadata?.lastSignInTime || null,
            isYou: user.uid === req.admin.uid,
            isSuperAdmin: (user.email || "").toLowerCase() === SUPER_ADMIN_EMAIL,
          });
        }
      }
      pageToken = result.pageToken;
    } while (pageToken);
    return res.json({ success: true, admins });
  } catch (error) {
    console.error("List admins error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

router.post("/admins", verifyAdmin, async (req, res) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "اكتب إيميل صحيح." });
    }
    let user;
    try {
      user = await auth.getUserByEmail(email);
    } catch (e) {
      if (e.code === "auth/user-not-found") {
        return res.status(404).json({
          success: false,
          message: "الإيميل ده مش مسجل في الموقع لسه. خليه يعمل حساب الأول وبعدين ضيفه أدمن.",
        });
      }
      throw e;
    }
    if (user.customClaims?.admin === true) {
      return res.json({ success: true, message: "الحساب ده أدمن أصلًا." });
    }
    await auth.setCustomUserClaims(user.uid, { ...(user.customClaims || {}), admin: true });
    return res.json({
      success: true,
      message: "بقى أدمن. خليه يعمل تسجيل خروج ودخول تاني عشان الصلاحية تظهر.",
    });
  } catch (error) {
    console.error("Add admin error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

router.delete("/admins/:uid", verifyAdmin, async (req, res) => {
  try {
    if (req.params.uid === req.admin.uid) {
      return res.status(400).json({ success: false, message: "ما تقدرش تشيل نفسك من الأدمن." });
    }
    const user = await auth.getUser(req.params.uid);
    if ((user.email || "").toLowerCase() === SUPER_ADMIN_EMAIL) {
      return res.status(403).json({ success: false, message: "الأدمن الأساسي ما حدش يقدر يشيله." });
    }
    const claims = { ...(user.customClaims || {}) };
    delete claims.admin;
    await auth.setCustomUserClaims(user.uid, claims);
    await auth.revokeRefreshTokens(user.uid);
    return res.json({ success: true, message: "اتشال من الأدمن." });
  } catch (error) {
    console.error("Remove admin error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة، جرّب تاني." });
  }
});

// إرسال إيميل عرض لكل الحسابات + مشتركين النشرة.
// محتاج متغيرات SMTP على Render: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
router.post("/send-offer", verifyAdmin, async (req, res) => {
  try {
    const subject = typeof req.body?.subject === "string" ? req.body.subject.trim().slice(0, 150) : "";
    const message = typeof req.body?.message === "string" ? req.body.message.trim().slice(0, 5000) : "";
    if (!subject || !message) {
      return res.status(400).json({ success: false, message: "اكتب عنوان ونص العرض." });
    }
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      return res.status(503).json({
        success: false,
        code: "SMTP_NOT_CONFIGURED",
        message: "إرسال الإيميلات لسه مش متفعل: ضيف متغيرات SMTP_HOST وSMTP_USER وSMTP_PASS على Render الأول.",
      });
    }
    const [usersSnap, subsSnap] = await Promise.all([
      db.collection("users").get(),
      db.collection("newsletterSubscribers").get(),
    ]);
    const emails = new Set();
    for (const doc of usersSnap.docs) {
      const u = doc.data();
      if (u.email && u.banned !== true) emails.add(u.email.toLowerCase());
    }
    for (const doc of subsSnap.docs) {
      if (doc.data().email) emails.add(doc.data().email.toLowerCase());
    }
    if (emails.size === 0) {
      return res.status(400).json({ success: false, message: "مفيش إيميلات مسجلة لسه." });
    }
    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: Number(SMTP_PORT || 587) === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    const from = SMTP_FROM || SMTP_USER;
    let sent = 0;
    const failed = [];
    for (const email of emails) {
      try {
        await transporter.sendMail({
          from: `NOVELLE <${from}>`,
          to: email,
          subject,
          text: message,
          html: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.8">${message.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/\n/g,"<br>")}</div>`,
        });
        sent += 1;
      } catch {
        failed.push(email);
      }
    }
    return res.json({
      success: true,
      message: `اتبعت العرض لـ ${sent} إيميل${failed.length ? ` وفشل مع ${failed.length}` : ""}.`,
      sent,
      failed: failed.length,
    });
  } catch (error) {
    console.error("Send offer error:", error);
    return res.status(500).json({ success: false, message: "حصلت مشكلة في الإرسال، جرّب تاني." });
  }
});

module.exports = router;