const express = require("express");
const { db } = require("./firebaseAdmin");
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

module.exports = router;