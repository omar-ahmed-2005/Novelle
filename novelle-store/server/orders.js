const express = require("express");
const { db } = require("./firebaseAdmin");

const router = express.Router();

const productsRef = db.collection("products");
const couponsRef = db.collection("coupons");
const shippingRef = db.collection("shippingZones");
const ordersRef = db.collection("orders");

const DEPOSIT_AMOUNT = 100;

// DATE HELPER
const parseDate = (value) => {
  if (!value) return null;

  if (value.toDate && typeof value.toDate === "function") {
    return value.toDate();
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

// CREATE NEW ORDER
router.post("/", async (req, res) => {
  try {
    const {
      customer,
      items,
      paymentMethod,
      notes,
      couponCode,
    } = req.body;

    // =========================
    // VALIDATE CUSTOMER
    // =========================

    if (
      !customer ||
      typeof customer.fullName !== "string" ||
      !customer.fullName.trim() ||
      !/^01\d{9}$/.test(customer.phone || "") ||
      typeof customer.governorate !== "string" ||
      !customer.governorate.trim() ||
      typeof customer.city !== "string" ||
      !customer.city.trim() ||
      typeof customer.address !== "string" ||
      !customer.address.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Customer information is invalid or incomplete",
      });
    }

    // =========================
    // VALIDATE PRODUCTS
    // =========================

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Order must contain at least one product",
      });
    }

    if (items.length > 50) {
      return res.status(400).json({
        success: false,
        message: "Too many products in one order",
      });
    }

    if (paymentMethod !== "cod") {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    // =========================
    // GET SHIPPING ZONE
    // =========================

    const governorate = customer.governorate.trim();

    const shippingSnapshot = await shippingRef
      .where("governorate", "==", governorate)
      .limit(1)
      .get();

    if (shippingSnapshot.empty) {
      return res.status(400).json({
        success: false,
        message: "Shipping is not available for this governorate",
      });
    }

    const shippingZoneDoc = shippingSnapshot.docs[0];
    const shippingZone = shippingZoneDoc.data();

    if (shippingZone.active !== true) {
      return res.status(400).json({
        success: false,
        message: "Shipping is currently unavailable for this governorate",
      });
    }

    const shippingCost = Number(shippingZone.cost);
    const deliveryDays = Number(shippingZone.deliveryDays);

    if (
      !Number.isFinite(shippingCost) ||
      shippingCost < 0 ||
      !Number.isInteger(deliveryDays) ||
      deliveryDays < 1
    ) {
      return res.status(500).json({
        success: false,
        message: "Invalid shipping configuration",
      });
    }

    // =========================
    // VERIFY PRODUCTS
    // =========================

    let subtotal = 0;
    const verifiedItems = [];

    for (const item of items) {
      const productCode = item.productCode || item.id;
      const quantity = Number(item.quantity);

      if (
        typeof productCode !== "string" ||
        !/^NVL-\d{4}$/.test(productCode) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid product information",
        });
      }

      const productDoc = await productsRef.doc(productCode).get();

      if (!productDoc.exists) {
        return res.status(400).json({
          success: false,
          message: `Product ${productCode} does not exist`,
        });
      }

      const product = productDoc.data();

      if (product.active !== true) {
        return res.status(400).json({
          success: false,
          message: `Product ${productCode} is unavailable`,
        });
      }

      const originalPrice = Number(product.price);
      const discount = Number(product.discount || 0);

      if (
        !Number.isFinite(originalPrice) ||
        originalPrice < 0 ||
        !Number.isFinite(discount) ||
        discount < 0 ||
        discount > 100
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid price information for ${productCode}`,
        });
      }

      const finalPrice = Number(
        (originalPrice * (1 - discount / 100)).toFixed(2)
      );

      const itemTotal = Number(
        (finalPrice * quantity).toFixed(2)
      );

      subtotal += itemTotal;

      verifiedItems.push({
        id: productCode,
        productCode,
        name: product.name || "",
        nameAr: product.nameAr || "",
        originalPrice,
        discount,
        price: finalPrice,
        quantity,
        total: itemTotal,
      });
    }

    subtotal = Number(subtotal.toFixed(2));

    // =========================
    // VALIDATE COUPON CODE
    // =========================

    let normalizedCouponCode = null;

    if (couponCode && couponCode !== "null") {
      if (
        typeof couponCode !== "string" ||
        !/^[A-Z0-9_-]{2,50}$/i.test(couponCode.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid coupon code",
        });
      }

      normalizedCouponCode = couponCode.trim().toUpperCase();
    }

    // =========================
    // ORDER VARIABLES
    // =========================

    const orderRef = ordersRef.doc();
    const now = new Date();

    let couponDiscount = 0;
    let finalTotal = 0;
    let couponDetails = null;

    let depositAmount = 0;
    let remainingAmount = 0;

    // =========================
    // FIRESTORE TRANSACTION
    // =========================

    await db.runTransaction(async (transaction) => {
      let couponRef = null;
      let coupon = null;

      // COUPON VALIDATION
      if (normalizedCouponCode) {
        couponRef = couponsRef.doc(normalizedCouponCode);

        const couponDoc = await transaction.get(couponRef);

        if (!couponDoc.exists) {
          throw new Error("COUPON_NOT_FOUND");
        }

        coupon = couponDoc.data();

        if (coupon.active !== true) {
          throw new Error("COUPON_INACTIVE");
        }

        const startDate = parseDate(coupon.startDate);

        if (startDate && now < startDate) {
          throw new Error("COUPON_NOT_STARTED");
        }

        const expiryDate = parseDate(coupon.expiryDate);

        if (expiryDate && now > expiryDate) {
          throw new Error("COUPON_EXPIRED");
        }

        const usageLimit = Number(coupon.usageLimit || 0);
        const usageCount = Number(coupon.usageCount || 0);

        if (usageLimit > 0 && usageCount >= usageLimit) {
          throw new Error("COUPON_USAGE_LIMIT_REACHED");
        }

        const minimumOrder = Number(coupon.minimumOrder || 0);

        if (
          !Number.isFinite(minimumOrder) ||
          minimumOrder < 0 ||
          subtotal < minimumOrder
        ) {
          throw new Error("COUPON_MINIMUM_ORDER_NOT_MET");
        }

        const discountValue = Number(coupon.discountValue);

        if (
          !Number.isFinite(discountValue) ||
          discountValue <= 0
        ) {
          throw new Error("INVALID_COUPON_VALUE");
        }

        if (coupon.discountType === "percentage") {
          if (discountValue > 100) {
            throw new Error("INVALID_COUPON_VALUE");
          }

          couponDiscount = subtotal * (discountValue / 100);
        } else if (coupon.discountType === "fixed") {
          couponDiscount = discountValue;
        } else {
          throw new Error("INVALID_COUPON_TYPE");
        }

        couponDiscount = Number(
          Math.min(couponDiscount, subtotal).toFixed(2)
        );

        couponDetails = {
          code: normalizedCouponCode,
          discountType: coupon.discountType,
          discountValue,
          discountAmount: couponDiscount,
        };
      }

      // =========================
      // CALCULATE FINAL TOTAL
      // =========================

      const productsTotal = Number(
        Math.max(0, subtotal - couponDiscount).toFixed(2)
      );

      // ADD SHIPPING COST
      finalTotal = Number(
        (productsTotal + shippingCost).toFixed(2)
      );

      // =========================
      // CALCULATE DEPOSIT
      // =========================

      depositAmount = Math.min(
        DEPOSIT_AMOUNT,
        finalTotal
      );

      remainingAmount = Number(
        Math.max(0, finalTotal - depositAmount).toFixed(2)
      );

      // =========================
      // ORDER DATA
      // =========================

      const orderData = {
        customer: {
          fullName: customer.fullName.trim(),
          phone: customer.phone,

          email:
            typeof customer.email === "string"
              ? customer.email.trim()
              : "",

          governorate,
          city: customer.city.trim(),
          address: customer.address.trim(),
        },

        items: verifiedItems,

        paymentMethod,

        notes:
          typeof notes === "string"
            ? notes.trim().slice(0, 1000)
            : "",

        // PRODUCTS TOTAL
        subtotal,

        // COUPON
        coupon: couponDetails,
        couponDiscount,

        // SHIPPING
        shipping: {
          zoneId: shippingZoneDoc.id,
          governorate,
          cost: shippingCost,
          deliveryDays,
          notes: shippingZone.notes || "",
        },

        shippingCost,
        deliveryDays,

        // FINAL TOTAL
        total: finalTotal,

        // DEPOSIT
        depositAmount,
        remainingAmount,
        depositStatus: "awaiting_confirmation",

        currency: "EGP",

        status: "pending",

        createdAt: now,
      };

      // CREATE ORDER
      transaction.create(orderRef, orderData);

      // UPDATE COUPON USAGE
      if (couponRef) {
        transaction.update(couponRef, {
          usageCount: Number(coupon.usageCount || 0) + 1,
        });
      }
    });

    // =========================
    // SUCCESS RESPONSE
    // =========================

    return res.status(201).json({
      success: true,
      message: "Order created successfully",

      orderId: orderRef.id,

      subtotal,
      couponDiscount,

      shippingCost,
      deliveryDays,

      total: finalTotal,

      depositAmount,
      remainingAmount,

      depositStatus: "awaiting_confirmation",

      coupon: couponDetails,

      shipping: {
        governorate,
        cost: shippingCost,
        deliveryDays,
      },

      items: verifiedItems,
    });

  } catch (error) {
    console.error("Create Order Error:", error);

    const couponErrors = {
      COUPON_NOT_FOUND: "Coupon not found",
      COUPON_INACTIVE: "This coupon is inactive",
      COUPON_NOT_STARTED: "This coupon is not active yet",
      COUPON_EXPIRED: "This coupon has expired",
      COUPON_USAGE_LIMIT_REACHED: "Coupon usage limit reached",
      COUPON_MINIMUM_ORDER_NOT_MET: "Minimum order amount not reached",
      INVALID_COUPON_VALUE: "Invalid coupon discount value",
      INVALID_COUPON_TYPE: "Invalid coupon discount type",
    };

    if (couponErrors[error.message]) {
      return res.status(400).json({
        success: false,
        message: couponErrors[error.message],
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create order",
    });
  }
});

module.exports = router;