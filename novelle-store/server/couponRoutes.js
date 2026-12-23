const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");

const router = express.Router();
const couponsRef = db.collection("coupons");

// VALIDATE COUPON - PUBLIC
router.post("/validate", async (req, res) => {
  try {
    const code = String(req.body.code || "")
      .trim()
      .toUpperCase();

    const orderAmount = Number(req.body.orderAmount);

    if (!code || !Number.isFinite(orderAmount) || orderAmount < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon information",
      });
    }

    const couponDoc = await couponsRef.doc(code).get();

    if (!couponDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    const coupon = couponDoc.data();
    const now = new Date();

    if (!coupon.active) {
      return res.status(400).json({
        success: false,
        message: "This coupon is inactive",
      });
    }

    if (
      coupon.startDate &&
      now < new Date(coupon.startDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "This coupon is not active yet",
      });
    }

    if (
      coupon.expiryDate &&
      now > new Date(coupon.expiryDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "This coupon has expired",
      });
    }

    const usageCount = Number(coupon.usageCount || 0);
    const usageLimit = Number(coupon.usageLimit || 0);

    if (usageLimit > 0 && usageCount >= usageLimit) {
      return res.status(400).json({
        success: false,
        message: "Coupon usage limit reached",
      });
    }

    if (orderAmount < Number(coupon.minimumOrder || 0)) {
      return res.status(400).json({
        success: false,
        message: `Minimum order amount is ${coupon.minimumOrder} EGP`,
      });
    }

    // كوبون مخصص لتصنيف: الخصم على منتجات التصنيف ده بس
    let eligibleAmount = orderAmount;
    if (coupon.category) {
      const items = Array.isArray(req.body.items) ? req.body.items : [];
      eligibleAmount = items
        .filter((item) => Array.isArray(item.categoryPath) && item.categoryPath[0] === coupon.category)
        .reduce((total, item) => total + Number(item.total || 0), 0);
      if (eligibleAmount <= 0) {
        return res.status(400).json({ success: false, message: "الكوبون ده مخصص لتصنيف معين ومفيش منتجات منه في السلة." });
      }
    }

    let discountAmount = 0;

    if (coupon.discountType === "percentage") {
      discountAmount =
        eligibleAmount * (Number(coupon.discountValue) / 100);
    } else if (coupon.discountType === "fixed") {
      discountAmount = Number(coupon.discountValue);
    } else if (coupon.discountType === "freeShipping") {
      discountAmount = 0;
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid coupon type",
      });
    }

    discountAmount = Number(
      Math.min(discountAmount, eligibleAmount).toFixed(2)
    );

    return res.status(200).json({
      success: true,
      message: "Coupon applied successfully",
      coupon: {
        code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        category: coupon.category || "",
        freeShipping: coupon.discountType === "freeShipping",
      },
      discountAmount,
      finalTotal: Number(
        (orderAmount - discountAmount).toFixed(2)
      ),
    });
  } catch (error) {
    console.error("Validate Coupon Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to validate coupon",
    });
  }
});

// GET ALL COUPONS - ADMIN
router.get("/admin/all", verifyAdmin, async (req, res) => {
  try {
    const snapshot = await couponsRef.get();

    const coupons = snapshot.docs.map((doc) => ({
      ...doc.data(),
      code: doc.id,
    }));

    return res.status(200).json({
      success: true,
      coupons,
    });
  } catch (error) {
    console.error("Get Coupons Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve coupons",
    });
  }
});

// CREATE COUPON - ADMIN
router.post("/admin", verifyAdmin, async (req, res) => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minimumOrder,
      usageLimit,
      startDate,
      expiryDate,
      category,
    } = req.body;

    const couponCode = String(code || "")
      .trim()
      .toUpperCase();

    const value = Number(discountValue);
    const minimum = Number(minimumOrder || 0);
    const limit = Number(usageLimit || 0);

    if (!/^[A-Z0-9_-]{3,30}$/.test(couponCode)) {
      return res.status(400).json({
        success: false,
        message: "Coupon code must be 3-30 characters",
      });
    }

    if (!["percentage", "fixed", "freeShipping"].includes(discountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
    }

    if (
      discountType !== "freeShipping" &&
      (!Number.isFinite(value) ||
      value <= 0 ||
      (discountType === "percentage" && value > 100))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount value",
      });
    }

    if (
      !Number.isFinite(minimum) ||
      minimum < 0 ||
      !Number.isInteger(limit) ||
      limit < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid minimum order or usage limit",
      });
    }

    if (startDate && Number.isNaN(Date.parse(startDate))) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date",
      });
    }

    if (expiryDate && Number.isNaN(Date.parse(expiryDate))) {
      return res.status(400).json({
        success: false,
        message: "Invalid expiry date",
      });
    }

    if (
      startDate &&
      expiryDate &&
      new Date(expiryDate) <= new Date(startDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry date must be after start date",
      });
    }

    const couponRef = couponsRef.doc(couponCode);

    const existingCoupon = await couponRef.get();

    if (existingCoupon.exists) {
      return res.status(409).json({
        success: false,
        message: "Coupon code already exists",
      });
    }

    const couponData = {
      discountType,
      discountValue: discountType === "freeShipping" ? 0 : value,
      category: String(category || "").trim().toLowerCase().slice(0, 60),
      minimumOrder: minimum,
      usageLimit: limit,
      usageCount: 0,
      startDate: startDate || null,
      expiryDate: expiryDate || null,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await couponRef.set(couponData);

    return res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      coupon: {
        ...couponData,
        code: couponCode,
      },
    });
  } catch (error) {
    console.error("Create Coupon Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create coupon",
    });
  }
});

// UPDATE COUPON - ADMIN
router.patch("/admin/:code", verifyAdmin, async (req, res) => {
  try {
    const code = String(req.params.code)
      .trim()
      .toUpperCase();

    const couponRef = couponsRef.doc(code);
    const couponDoc = await couponRef.get();

    if (!couponDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    const allowedFields = [
      "discountType",
      "discountValue",
      "minimumOrder",
      "usageLimit",
      "startDate",
      "expiryDate",
      "active",
      "category",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid updates provided",
      });
    }

    const currentCoupon = couponDoc.data();

    const discountType =
      updates.discountType ?? currentCoupon.discountType;

    const discountValue = Number(
      updates.discountValue ?? currentCoupon.discountValue
    );

    const minimumOrder = Number(
      updates.minimumOrder ?? currentCoupon.minimumOrder
    );

    const usageLimit = Number(
      updates.usageLimit ?? currentCoupon.usageLimit
    );

    if (!["percentage", "fixed", "freeShipping"].includes(discountType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
    }

    if (
      !Number.isFinite(discountValue) ||
      discountValue <= 0 ||
      (discountType === "percentage" && discountValue > 100)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount value",
      });
    }

    if (
      !Number.isFinite(minimumOrder) ||
      minimumOrder < 0 ||
      !Number.isInteger(usageLimit) ||
      usageLimit < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid minimum order or usage limit",
      });
    }

    const startDate =
      updates.startDate !== undefined
        ? updates.startDate
        : currentCoupon.startDate;

    const expiryDate =
      updates.expiryDate !== undefined
        ? updates.expiryDate
        : currentCoupon.expiryDate;

    if (
      startDate &&
      Number.isNaN(Date.parse(startDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid start date",
      });
    }

    if (
      expiryDate &&
      Number.isNaN(Date.parse(expiryDate))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid expiry date",
      });
    }

    if (
      startDate &&
      expiryDate &&
      new Date(expiryDate) <= new Date(startDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Expiry date must be after start date",
      });
    }

    updates.discountValue = discountValue;
    updates.minimumOrder = minimumOrder;
    updates.usageLimit = usageLimit;
    updates.updatedAt = new Date();

    await couponRef.update(updates);

    const updatedDoc = await couponRef.get();

    return res.status(200).json({
      success: true,
      message: "Coupon updated successfully",
      coupon: {
        ...updatedDoc.data(),
        code,
      },
    });
  } catch (error) {
    console.error("Update Coupon Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update coupon",
    });
  }
});

// DELETE COUPON - ADMIN
router.delete("/admin/:code", verifyAdmin, async (req, res) => {
  try {
    const code = String(req.params.code)
      .trim()
      .toUpperCase();

    const couponRef = couponsRef.doc(code);
    const couponDoc = await couponRef.get();

    if (!couponDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
    }

    await couponRef.delete();

    return res.status(200).json({
      success: true,
      message: "Coupon deleted successfully",
    });
  } catch (error) {
    console.error("Delete Coupon Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete coupon",
    });
  }
});

module.exports = router;