const express = require("express");
const crypto = require("crypto");
const { db } = require("./firebaseAdmin");
const { createRateLimiter } = require("./rateLimit");
const {
  mergeOrderItems,
  hasSizes,
  applyStockDelta,
} = require("./sizes");
const { optionalCustomer } = require("./middleware/customerAuth");
const { defaultZoneFor } = require("./governorates");
const { priceCustomFrame, isValidCustomImage } = require("./customFrame");

const router = express.Router();

const productsRef = db.collection("products");
const couponsRef = db.collection("coupons");
const shippingRef = db.collection("shippingZones");
const ordersRef = db.collection("orders");
const idempotencyRef = db.collection("orderIdempotency");
const collectionsRef = db.collection("collections");

const DEPOSIT_AMOUNT = 100;

// حماية من الطلبات الوهمية: حد أقصى 10 محاولات إنشاء طلب كل 10 دقايق من نفس الـ IP
const createOrderLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: "طلبات كتير في وقت قصير، استنى شوية وجرّب تاني.",
});

// تتبع الطلب: حد أقصى 20 محاولة كل 10 دقايق من نفس الـ IP
const trackOrderLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  message: "محاولات كتير في وقت قصير، استنى شوية وجرّب تاني.",
});

const parseDate = (value) => {
  if (!value) return null;
  if (value.toDate && typeof value.toDate === "function") {
    return value.toDate();
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// خطأ معروف برسالة عربية واضحة للعميل
class OrderError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

// رد الطلب الموجود أصلًا (idempotency) من غير ما نعمل طلب جديد
async function existingOrderResponse(res, orderId) {
  const orderDoc = await ordersRef.doc(orderId).get();
  if (!orderDoc.exists) return null;

  const order = orderDoc.data();

  return res.status(200).json({
    success: true,
    duplicate: true,
    message: "الطلب ده اتسجل قبل كده، مش هنعمل طلب تاني.",
    orderId,
    subtotal: order.subtotal,
    couponDiscount: order.couponDiscount,
    shippingCost: order.shippingCost,
    deliveryDays: order.deliveryDays,
    total: order.total,
    depositAmount: order.depositAmount,
    remainingAmount: order.remainingAmount,
    depositStatus: order.depositStatus,
    coupon: order.coupon || null,
    shipping: order.shipping
      ? {
          governorate: order.shipping.governorate,
          cost: order.shipping.cost,
          deliveryDays: order.shipping.deliveryDays,
        }
      : null,
    items: order.items || [],
  });
}

// CREATE NEW ORDER
router.post("/", createOrderLimiter, optionalCustomer, async (req, res) => {
  try {
    const { customer, items, paymentMethod, notes, couponCode } = req.body;

    // IDEMPOTENCY KEY: الفرونت بيبعت مفتاح واحد لكل محاولة شراء
    // وبيعيد استخدامه عند إعادة المحاولة أو الدوس مرتين.
    const rawIdempotencyKey =
      req.get("Idempotency-Key") || req.body.idempotencyKey;

    let idempotencyDocRef = null;

    if (rawIdempotencyKey !== undefined && rawIdempotencyKey !== null) {
      if (
        typeof rawIdempotencyKey !== "string" ||
        !/^[A-Za-z0-9_-]{8,128}$/.test(rawIdempotencyKey)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid idempotency key",
        });
      }

      const keyHash = crypto
        .createHash("sha256")
        .update(rawIdempotencyKey)
        .digest("hex");

      idempotencyDocRef = idempotencyRef.doc(keyHash);

      const existing = await idempotencyDocRef.get();

      if (existing.exists && existing.data().orderId) {
        const response = await existingOrderResponse(
          res,
          existing.data().orderId
        );
        if (response) return response;
      }
    }

    // VALIDATE CUSTOMER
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

    // VALIDATE PRODUCTS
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

    // سطور المجموعات (bundles) لوحدها، وباقي السطور منتجات عادية
    const collectionLines = [];
    const productLines = [];
    const customLines = [];
    for (const item of items) {
      if (item?.type === "custom-frame") {
        // برواز بصورة العميل: السعر بيتحسب في السيرفر من المقاس،
        // والصورة لازم تكون data URL سليمة وفي حدود الحجم.
        const priced = priceCustomFrame(item.sizeLabel, item.quantity);
        if (!priced || !isValidCustomImage(item.customImage)) {
          return res.status(400).json({
            success: false,
            message: "بيانات البرواز المخصص مش سليمة: اختار مقاس وارفع صورة واضحة.",
          });
        }
        customLines.push({ sizeLabel: item.sizeLabel, customImage: item.customImage, ...priced });
      } else if (item?.type === "collection" || item?.collectionId) {
        const quantity = Number(item?.quantity);
        if (
          typeof item.collectionId !== "string" ||
          !/^[A-Za-z0-9_-]{1,64}$/.test(item.collectionId) ||
          !Number.isInteger(quantity) ||
          quantity < 1 ||
          quantity > 20
        ) {
          return res.status(400).json({
            success: false,
            message: "بيانات المجموعة مش سليمة.",
          });
        }
        const existing = collectionLines.find(
          (line) => line.collectionId === item.collectionId
        );
        if (existing) existing.quantity += quantity;
        else collectionLines.push({ collectionId: item.collectionId, quantity });
      } else {
        productLines.push(item);
      }
    }

    const mergedItems = productLines.length
      ? mergeOrderItems(productLines)
      : [];

    if (!mergedItems) {
      return res.status(400).json({
        success: false,
        message: "Invalid product information",
      });
    }

    // GET SHIPPING ZONE
    const governorate = customer.governorate.trim();

    const shippingSnapshot = await shippingRef
      .where("governorate", "==", governorate)
      .limit(1)
      .get();

    // لو المحافظة مش متسجلة في Firestore، السعر الافتراضي بيشتغل
    const fallbackZone = shippingSnapshot.empty
      ? defaultZoneFor(governorate)
      : null;

    if (shippingSnapshot.empty && !fallbackZone) {
      return res.status(400).json({
        success: false,
        message: "Shipping is not available for this governorate",
      });
    }

    const shippingZoneDoc = shippingSnapshot.empty
      ? { id: fallbackZone.id }
      : shippingSnapshot.docs[0];
    const shippingZone = shippingSnapshot.empty
      ? fallbackZone
      : shippingSnapshot.docs[0].data();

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

    // VALIDATE COUPON CODE FORMAT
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

    const orderRef = ordersRef.doc();
    const now = new Date();

    let verifiedItems = [];
    let subtotal = 0;
    let couponDiscount = 0;
    let finalTotal = 0;
    let effectiveShippingCost = shippingCost;
    let couponDetails = null;
    let depositAmount = 0;
    let remainingAmount = 0;

    // FIRESTORE TRANSACTION: كل القراءات الأول وبعدين الكتابات —
    // فحص المخزون وخصمه، الكوبون، إنشاء الطلب، ومفتاح الـ idempotency،
    // كله ذريًا فمفيش بيع زيادة ولا طلب مكرر.
    await db.runTransaction(async (transaction) => {
      // --- قراءات ---
      if (idempotencyDocRef) {
        const idempotencyDoc = await transaction.get(idempotencyDocRef);
        if (idempotencyDoc.exists) {
          throw new OrderError(
            "DUPLICATE_ORDER",
            "الطلب ده اتسجل قبل كده.",
            { orderId: idempotencyDoc.data().orderId }
          );
        }
      }

      // قراءة كل منتج مرة واحدة حتى لو الطلب فيه كذا مقاس منه
      const productDocsByCode = new Map();
      for (const item of mergedItems) {
        if (!productDocsByCode.has(item.productCode)) {
          const doc = await transaction.get(
            productsRef.doc(item.productCode)
          );
          productDocsByCode.set(item.productCode, doc);
        }
      }
      const productDocs = mergedItems.map((item) => ({
        item,
        doc: productDocsByCode.get(item.productCode),
      }));

      // قراءة المجموعات ومنتجاتها
      const collectionDocs = [];
      for (const line of collectionLines) {
        const doc = await transaction.get(
          collectionsRef.doc(line.collectionId)
        );
        collectionDocs.push({ line, doc });
        if (doc.exists) {
          for (const code of doc.data().productCodes || []) {
            if (!productDocsByCode.has(code)) {
              productDocsByCode.set(
                code,
                await transaction.get(productsRef.doc(code))
              );
            }
          }
        }
      }

      let couponRef = null;
      let coupon = null;
      if (normalizedCouponCode) {
        couponRef = couponsRef.doc(normalizedCouponCode);
        const couponDoc = await transaction.get(couponRef);
        if (!couponDoc.exists) {
          throw new Error("COUPON_NOT_FOUND");
        }
        coupon = couponDoc.data();
      }

      // --- فحص المنتجات والمخزون وحساب الإجمالي ---
      verifiedItems = [];
      subtotal = 0;

      for (const { item, doc } of productDocs) {
        if (!doc.exists) {
          throw new OrderError(
            "PRODUCT_NOT_FOUND",
            `المنتج ${item.productCode} مش موجود.`,
            { productCode: item.productCode }
          );
        }

        const product = doc.data();
        const displayName =
          product.nameAr || product.name || item.productCode;

        if (product.active !== true) {
          throw new OrderError(
            "PRODUCT_UNAVAILABLE",
            `المنتج ${displayName} مش متاح حاليًا.`,
            { productCode: item.productCode }
          );
        }

        // المقاس: لو المنتج له مقاسات، العميل لازم يختار مقاس موجود،
        // والسعر والمخزون بييجوا من المقاس نفسه مش من المنتج ككل.
        let selectedSize = null;

        if (hasSizes(product)) {
          if (!item.sizeId) {
            throw new OrderError(
              "SIZE_REQUIRED",
              `اختار مقاس ${displayName} الأول.`,
              { productCode: item.productCode }
            );
          }

          selectedSize =
            product.sizes.find((size) => size.id === item.sizeId) || null;

          if (!selectedSize) {
            throw new OrderError(
              "SIZE_NOT_FOUND",
              `المقاس اللي اخترته من ${displayName} مش متاح، اختار مقاس تاني.`,
              { productCode: item.productCode, sizeId: item.sizeId }
            );
          }
        } else if (item.sizeId) {
          throw new OrderError(
            "SIZE_NOT_FOUND",
            `المقاس اللي اخترته من ${displayName} مش متاح، اختار مقاس تاني.`,
            { productCode: item.productCode, sizeId: item.sizeId }
          );
        }

        const stock = Number(
          selectedSize ? selectedSize.stock ?? 0 : product.stock ?? 0
        );
        const sizeSuffix = selectedSize
          ? ` مقاس ${selectedSize.label}`
          : "";

        if (!Number.isFinite(stock) || stock < item.quantity) {
          const available = Number.isFinite(stock)
            ? Math.max(0, Math.floor(stock))
            : 0;
          throw new OrderError(
            "INSUFFICIENT_STOCK",
            available > 0
              ? `الكمية المتاحة من ${displayName}${sizeSuffix} هي ${available} بس.`
              : `المنتج ${displayName}${sizeSuffix} خلص من المخزون.`,
            {
              productCode: item.productCode,
              sizeId: item.sizeId,
              available,
            }
          );
        }

        const originalPrice = Number(
          selectedSize ? selectedSize.price : product.price
        );
        const discount = Number(product.discount || 0);

        if (
          !Number.isFinite(originalPrice) ||
          originalPrice < 0 ||
          !Number.isFinite(discount) ||
          discount < 0 ||
          discount > 100
        ) {
          throw new OrderError(
            "INVALID_PRICE",
            `بيانات سعر المنتج ${item.productCode} مش سليمة.`,
            { productCode: item.productCode }
          );
        }

        const finalPrice = Number(
          (originalPrice * (1 - discount / 100)).toFixed(2)
        );
        const itemTotal = Number((finalPrice * item.quantity).toFixed(2));

        subtotal += itemTotal;

        verifiedItems.push({
          id: item.productCode,
          productCode: item.productCode,
          name: product.name || "",
          nameAr: product.nameAr || "",
          categoryPath: product.categoryPath || [product.category].filter(Boolean),
          sizeId: selectedSize ? selectedSize.id : null,
          sizeLabel: selectedSize ? selectedSize.label : null,
          originalPrice,
          discount,
          price: finalPrice,
          quantity: item.quantity,
          total: itemTotal,
        });
      }

      // --- فحص المجموعات: السعر من Firestore، والمخزون من كل منتج جواها ---
      for (const { line, doc } of collectionDocs) {
        if (!doc.exists || doc.data().active !== true) {
          throw new OrderError(
            "COLLECTION_UNAVAILABLE",
            "المجموعة دي مش متاحة حاليًا.",
            { collectionId: line.collectionId }
          );
        }
        const collection = doc.data();
        const codes = Array.isArray(collection.productCodes)
          ? collection.productCodes
          : [];
        for (const code of codes) {
          const productDoc = productDocsByCode.get(code);
          if (!productDoc?.exists) {
            throw new OrderError(
              "PRODUCT_NOT_FOUND",
              `منتج من المجموعة (${code}) مش موجود.`,
              { productCode: code }
            );
          }
          const product = productDoc.data();
          const displayName = product.nameAr || product.name || code;
          if (product.active !== true) {
            throw new OrderError(
              "PRODUCT_UNAVAILABLE",
              `المنتج ${displayName} مش متاح حاليًا.`,
              { productCode: code }
            );
          }
          if (hasSizes(product)) {
            throw new OrderError(
              "COLLECTION_SIZED_PRODUCT",
              `المنتج ${displayName} بقى له مقاسات ومش هينفع يتباع ضمن مجموعة.`,
              { productCode: code }
            );
          }
          // المخزون المطلوب = كمية المجموعة + أي كمية من نفس المنتج لوحده في الطلب
          const standaloneQty = mergedItems
            .filter((i) => i.productCode === code)
            .reduce((sum, i) => sum + i.quantity, 0);
          const needed = line.quantity + standaloneQty;
          const stock = Number(product.stock ?? 0);
          if (!Number.isFinite(stock) || stock < needed) {
            throw new OrderError(
              "INSUFFICIENT_STOCK",
              `الكمية المتاحة من ${displayName} مش مكفية للمجموعة.`,
              { productCode: code, available: Math.max(0, Math.floor(stock || 0)) }
            );
          }
        }
        const bundlePrice = Number(collection.bundlePrice);
        if (!Number.isFinite(bundlePrice) || bundlePrice <= 0) {
          throw new OrderError(
            "INVALID_PRICE",
            "سعر المجموعة مش سليم.",
            { collectionId: line.collectionId }
          );
        }
        const itemTotal = Number((bundlePrice * line.quantity).toFixed(2));
        subtotal += itemTotal;
        verifiedItems.push({
          type: "collection",
          id: `COL-${line.collectionId}`,
          productCode: `COL-${line.collectionId}`,
          collectionId: line.collectionId,
          includedProductCodes: codes,
          name: collection.name || "",
          nameAr: collection.nameAr || "",
          sizeId: null,
          sizeLabel: null,
          originalPrice: bundlePrice,
          discount: 0,
          price: bundlePrice,
          quantity: line.quantity,
          total: itemTotal,
        });
      }

      // --- البرواز المخصص: من غير مخزون، والصورة بتتخزن مع الطلب ---
      for (const line of customLines) {
        subtotal += line.total;
        verifiedItems.push({
          type: "custom-frame",
          id: "CUSTOM-FRAME",
          productCode: "CUSTOM-FRAME",
          name: "Custom Frame (Customer Photo)",
          nameAr: "برواز بصورة العميل",
          categoryPath: ["frames"],
          sizeId: null,
          sizeLabel: line.sizeLabel,
          customImage: line.customImage,
          originalPrice: line.originalPrice,
          discount: line.discount,
          price: line.price,
          quantity: line.quantity,
          total: line.total,
        });
      }

      subtotal = Number(subtotal.toFixed(2));

      // --- الكوبون ---
      couponDiscount = 0;
      couponDetails = null;
      let freeShippingCoupon = false;

      if (coupon) {
        if (coupon.active !== true) throw new Error("COUPON_INACTIVE");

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

        // كوبون تصنيف: الخصم على منتجات التصنيف ده بس
        let eligibleSubtotal = subtotal;
        if (coupon.category) {
          eligibleSubtotal = verifiedItems
            .filter((item) => Array.isArray(item.categoryPath) && item.categoryPath[0] === coupon.category)
            .reduce((total, item) => total + Number(item.total || 0), 0);
          if (eligibleSubtotal <= 0) throw new Error("COUPON_CATEGORY_MISMATCH");
        }

        if (coupon.discountType === "freeShipping") {
          couponDiscount = 0;
          freeShippingCoupon = true;
        } else {
          if (!Number.isFinite(discountValue) || discountValue <= 0) {
            throw new Error("INVALID_COUPON_VALUE");
          }
          if (coupon.discountType === "percentage") {
            if (discountValue > 100) throw new Error("INVALID_COUPON_VALUE");
            couponDiscount = eligibleSubtotal * (discountValue / 100);
          } else if (coupon.discountType === "fixed") {
            couponDiscount = discountValue;
          } else {
            throw new Error("INVALID_COUPON_TYPE");
          }
        }

        couponDiscount = Number(
          Math.min(couponDiscount, eligibleSubtotal).toFixed(2)
        );

        couponDetails = {
          code: normalizedCouponCode,
          discountType: coupon.discountType,
          discountValue,
          discountAmount: couponDiscount,
        };
      }

      // --- الإجمالي والعربون ---
      const productsTotal = Number(
        Math.max(0, subtotal - couponDiscount).toFixed(2)
      );
      effectiveShippingCost = freeShippingCoupon ? 0 : shippingCost;
      finalTotal = Number((productsTotal + effectiveShippingCost).toFixed(2));
      depositAmount = Math.min(DEPOSIT_AMOUNT, finalTotal);
      remainingAmount = Number(
        Math.max(0, finalTotal - depositAmount).toFixed(2)
      );

      // --- كتابات: خصم المخزون (كتابة واحدة لكل منتج، شاملة مقاساته) ---
      const linesByProduct = new Map();
      for (const item of mergedItems) {
        if (!linesByProduct.has(item.productCode)) {
          linesByProduct.set(item.productCode, []);
        }
        linesByProduct.get(item.productCode).push(item);
      }
      for (const { line, doc } of collectionDocs) {
        for (const code of doc.data().productCodes || []) {
          if (!linesByProduct.has(code)) linesByProduct.set(code, []);
          linesByProduct.get(code).push({
            productCode: code,
            sizeId: null,
            quantity: line.quantity,
          });
        }
      }

      for (const [productCode, lines] of linesByProduct) {
        const doc = productDocsByCode.get(productCode);
        const result = applyStockDelta(doc.data(), lines, -1);

        if (!result.ok) {
          // المفروض الفحص اللي فوق مسكها، بس ده أمان إضافي قبل الكتابة
          throw new OrderError(
            "INSUFFICIENT_STOCK",
            "الكمية المطلوبة مش متاحة في المخزون.",
            { productCode, sizeId: result.sizeId, available: result.available ?? 0 }
          );
        }

        const productUpdate = {
          stock: result.stock,
          updatedAt: now.toISOString(),
        };
        if (result.sizes) productUpdate.sizes = result.sizes;

        transaction.update(doc.ref, productUpdate);
      }

      const orderData = {
        customer: {
          fullName: customer.fullName.trim(),
          phone: customer.phone,
          email:
            typeof customer.email === "string" && customer.email.trim()
              ? customer.email.trim()
              : req.customer?.email || "",
          governorate,
          city: customer.city.trim(),
          address: customer.address.trim(),
        },
        items: verifiedItems,
        customerUid: req.customer?.uid || null,
        paymentMethod,
        notes:
          typeof notes === "string" ? notes.trim().slice(0, 1000) : "",
        subtotal,
        coupon: couponDetails,
        couponDiscount,
        shipping: {
          zoneId: shippingZoneDoc.id,
          governorate,
          cost: effectiveShippingCost,
          deliveryDays,
          notes: shippingZone.notes || "",
        },
        shippingCost: effectiveShippingCost,
        deliveryDays,
        total: finalTotal,
        depositAmount,
        remainingAmount,
        depositStatus: "awaiting_confirmation",
        currency: "EGP",
        status: "pending",
        // أعلام عشان الإلغاء يرجّع المخزون/الكوبون مرة واحدة بس
        stockReserved: true,
        stockRestored: false,
        couponUsageCounted: Boolean(couponRef),
        couponUsageRestored: false,
        createdAt: now,
      };

      transaction.create(orderRef, orderData);

      if (couponRef) {
        transaction.update(couponRef, {
          usageCount: Number(coupon.usageCount || 0) + 1,
        });
      }

      if (idempotencyDocRef) {
        transaction.create(idempotencyDocRef, {
          orderId: orderRef.id,
          createdAt: now,
        });
      }
    });

    return res.status(201).json({
      success: true,
      message: "Order created successfully",
      orderId: orderRef.id,
      subtotal,
      couponDiscount,
      shippingCost: effectiveShippingCost,
      deliveryDays,
      total: finalTotal,
      depositAmount,
      remainingAmount,
      depositStatus: "awaiting_confirmation",
      coupon: couponDetails,
      shipping: { governorate, cost: effectiveShippingCost, deliveryDays },
      items: verifiedItems.map(({ customImage, ...rest }) => rest),
    });
  } catch (error) {
    // طلب مكرر وصل في نفس اللحظة: رجّع الطلب الأصلي
    if (error.code === "DUPLICATE_ORDER" && error.extra?.orderId) {
      const response = await existingOrderResponse(res, error.extra.orderId);
      if (response) return response;
    }

    if (error instanceof OrderError) {
      return res.status(400).json({
        success: false,
        code: error.code,
        message: error.message,
        messageAr: error.message,
        ...error.extra,
      });
    }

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

// TRACK ORDER (public, safe): رقم الطلب + نفس رقم التليفون.
// بيرجع الحالة والتواريخ بس، من غير أي بيانات عميل.
router.post("/track", trackOrderLimiter, async (req, res) => {
  try {
    const orderId =
      typeof req.body?.orderId === "string" ? req.body.orderId.trim() : "";
    const phone =
      typeof req.body?.phone === "string"
        ? req.body.phone.replace(/[\s-]/g, "")
        : "";

    const normalizedPhone = phone.startsWith("+20")
      ? `0${phone.slice(3)}`
      : phone.startsWith("20") && phone.length === 12
        ? `0${phone.slice(2)}`
        : phone;

    if (
      !orderId ||
      orderId.length > 100 ||
      !/^01\d{9}$/.test(normalizedPhone)
    ) {
      return res.status(400).json({
        success: false,
        message: "اكتب رقم الطلب ورقم التليفون صح.",
      });
    }

    const orderDoc = await ordersRef.doc(orderId).get();
    const order = orderDoc.exists ? orderDoc.data() : null;

    // رسالة واحدة عامة سواء الطلب مش موجود أو التليفون غلط
    if (!order || order.customer?.phone !== normalizedPhone) {
      return res.status(404).json({
        success: false,
        message: "مش لاقيين طلب بالبيانات دي، اتأكد من رقم الطلب والتليفون.",
      });
    }

    const toIso = (value) => {
      const date = parseDate(value);
      return date ? date.toISOString() : null;
    };

    return res.status(200).json({
      success: true,
      orderId,
      status: order.status || "pending",
      depositStatus: order.depositStatus || null,
      deliveryDays: order.deliveryDays ?? null,
      createdAt: toIso(order.createdAt),
      updatedAt: toIso(order.updatedAt),
    });
  } catch (error) {
    console.error("Track Order Error:", error);
    return res.status(500).json({
      success: false,
      message: "حصلت مشكلة، جرّب تاني كمان شوية.",
    });
  }
});

module.exports = router;
