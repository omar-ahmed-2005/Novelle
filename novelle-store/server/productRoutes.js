const express = require("express");
const router = express.Router();

const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const {
  validateCategoryPath,
  categoryPathFromLegacy,
  loadCategoryTree,
} = require("./categories");
const { validateSizes, deriveFromSizes } = require("./sizes");


const productsRef = db.collection("products");

// الصور متخزنة base64 جوه المنتج، ولو بعتّناها كلها في قايمة المنتجات
// الرد بيبقى 12 ميجا وبيبطّأ الموقع. ففي القايمة العامة بنبدّل الصورة
// بلينك صورة منفصل، والمتصفح بيحمّل كل صورة لوحدها وبيكاشها.
// صور المنتج: images[] هي الأساس، وimage = أول صورة (توافق مع القديم).
const MAX_PRODUCT_IMAGES = 8;
const MAX_IMAGE_LENGTH = 900000;
function sanitizeImages(images, image) {
  const list = Array.isArray(images) ? images : image ? [image] : [];
  const clean = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const value = item.trim();
    if (!value || value.length > MAX_IMAGE_LENGTH) continue;
    if (!value.startsWith("data:image/") && !/^https?:\/\//.test(value)) continue;
    if (!clean.includes(value)) clean.push(value);
    if (clean.length >= MAX_PRODUCT_IMAGES) break;
  }
  return clean;
}

function publicProduct(req, doc) {
  const data = doc.data();
  const product = { ...data, productCode: doc.id };
  const version = data.updatedAt?._seconds || data.createdAt?._seconds || "";
  const stored = sanitizeImages(data.images, data.image);
  product.images = stored.map((img, index) =>
    img.startsWith("data:")
      ? `${req.protocol}://${req.get("host")}/api/products/${doc.id}/image/${index}${version ? `?v=${version}` : ""}`
      : img
  );
  product.image = product.images[0] || "";
  return product;
}



// كاش في الذاكرة: قايمة المنتجات والصور ما تتقريش من Firestore كل مرة.
let listCache = { at: 0, host: "", products: null };
const imageCache = new Map();
function clearProductCache() { listCache = { at: 0, host: "", products: null }; imageCache.clear(); }

// GET ALL ACTIVE PRODUCTS - PUBLIC
router.get("/", async (req, res) => {
  try {
    const host = req.get("host");
    if (listCache.products && listCache.host === host && Date.now() - listCache.at < 60000) {
      return res.status(200).json({ success: true, count: listCache.products.length, products: listCache.products });
    }
    const snapshot = await productsRef
      .where("active", "==", true)
      .get();

    const products = snapshot.docs.map((doc) => publicProduct(req, doc));
    listCache = { at: Date.now(), host, products };

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve products",
    });
  }
});

// GET ALL PRODUCTS FOR ADMIN
router.get("/admin/all", verifyAdmin, async (req, res) => {
  try {
    const snapshot = await productsRef.get();

    const products = snapshot.docs.map((doc) => ({
      ...doc.data(),
      productCode: doc.id,
    }));

    return res.status(200).json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Get Admin Products Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve products",
    });
  }
});

// ADD NEW PRODUCT - ADMIN
router.post("/", verifyAdmin, async (req, res) => {
  clearProductCache();
  try {
    const {
      name,
      nameAr,
      category,
      categoryPath,
      price,
      discount,
      stock,
      image,
      images,
      description,
      descriptionAr,
      active,
      isBestSeller,
      isNew,
      sizes,
      productCode: requestedCode,
      sortOrder,
    } = req.body;

    // مسار التصنيف: ["frames", "religious", "quran"] — ولو ما اتبعتش
    // بنرجع للشكل القديم category لوحدها.
    const tree = await loadCategoryTree(db);
    const validCategoryPath =
      validateCategoryPath(categoryPath, tree) ||
      categoryPathFromLegacy(category, tree);

    // المقاسات اختيارية، وكل مقاس بسعره ومخزونه.
    // لو فيه مقاسات، سعر/مخزون المنتج بيتحسبوا منها هنا في السيرفر.
    const sizesResult = validateSizes(sizes);

    if (sizesResult.error) {
      return res.status(400).json({
        success: false,
        message: sizesResult.error,
      });
    }

    const validSizes = sizesResult.sizes;
    const derived =
      validSizes.length > 0 ? deriveFromSizes(validSizes) : null;

    if (!name || !validCategoryPath || (!derived && price === undefined)) {
      return res.status(400).json({
        success: false,
        message: "Name, a valid category path and price are required",
      });
    }

    const numericPrice = derived ? derived.price : Number(price);
    const numericDiscount = Number(discount || 0);
    const numericStock = derived ? derived.stock : Number(stock || 0);

    if (
      !Number.isFinite(numericPrice) ||
      numericPrice < 0 ||
      !Number.isFinite(numericDiscount) ||
      numericDiscount < 0 ||
      numericDiscount > 100 ||
      !Number.isFinite(numericStock) ||
      numericStock < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid price, discount or stock value",
      });
    }

    const customCode = String(requestedCode || "").trim();
    if (customCode && (!/^[A-Za-z0-9][A-Za-z0-9-_]{1,39}$/.test(customCode) || customCode.toLowerCase() === "admin")) {
      return res.status(400).json({ success: false, message: "الـ ID لازم يكون حروف وأرقام و - أو _ بس، من غير مسافات." });
    }

    const counterRef = db.collection("counters").doc("products");

    const product = await db.runTransaction(async (transaction) => {
      const counterDoc = await transaction.get(counterRef);

      let lastId = 8;

      if (counterDoc.exists) {
        lastId = counterDoc.data().lastId || 8;
      }

      const newId = lastId + 1;
      const productCode = customCode || `NVL-${String(newId).padStart(4, "0")}`;
      if (customCode) {
        const existing = await transaction.get(productsRef.doc(productCode));
        if (existing.exists) {
          const err = new Error("الـ ID ده مستخدم قبل كده، اختار ID تاني.");
          err.statusCode = 409;
          throw err;
        }
      }

      const newProduct = {
        name,
        nameAr: nameAr || "",
        category: validCategoryPath[0],
        subcategory: validCategoryPath[1] || "",
        categoryPath: validCategoryPath,
        price: numericPrice,
        discount: numericDiscount,
        stock: numericStock,
        images: sanitizeImages(images, image),
        image: sanitizeImages(images, image)[0] || "",
        description: description || "",
        descriptionAr: descriptionAr || "",
        active: active !== undefined ? active === true : true,
        isBestSeller: isBestSeller === true,
        isNew: isNew === true,
        sizes: validSizes,
        sortOrder: Math.max(0, parseInt(sortOrder, 10) || 0),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const productRef = productsRef.doc(productCode);

      transaction.set(productRef, newProduct);

      const numericMatch = productCode.match(/^NVL-(\d+)$/i);
      const counterValue = numericMatch ? Math.max(lastId, parseInt(numericMatch[1], 10)) : lastId;
      transaction.set(counterRef, { lastId: counterValue });

      return {
        ...newProduct,
        productCode,
      };
    });

    return res.status(201).json({
      success: true,
      message: "Product added successfully",
      product,
    });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    console.error("Add Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add product",
    });
  }
});




// تعديل جماعي عام: سعر/مخزون/خصم/إخفاء وإظهار - ADMIN
router.patch("/bulk", verifyAdmin, async (req, res) => {
  clearProductCache();
  try {
    const codes = Array.isArray(req.body.productCodes) ? [...new Set(req.body.productCodes.map(String))].slice(0, 200) : [];
    const u = req.body.updates || {};
    const updates = { updatedAt: new Date().toISOString() };
    if (u.discount !== undefined) { const v = Number(u.discount); if (!Number.isFinite(v) || v < 0 || v > 100) return res.status(400).json({ success: false, message: "الخصم من 0 لـ 100." }); updates.discount = v; }
    if (u.price !== undefined) { const v = Number(u.price); if (!Number.isFinite(v) || v < 0) return res.status(400).json({ success: false, message: "السعر مش مظبوط." }); updates.price = v; }
    if (u.stock !== undefined) { const v = Number(u.stock); if (!Number.isInteger(v) || v < 0) return res.status(400).json({ success: false, message: "المخزون لازم رقم صحيح." }); updates.stock = v; }
    if (u.active !== undefined) updates.active = u.active === true;
    let sizeStock = null;
    if (u.sizeStock !== undefined) { const v = Number(u.sizeStock); if (!Number.isInteger(v) || v < 0) return res.status(400).json({ success: false, message: "مخزون المقاس لازم رقم صحيح." }); sizeStock = v; }
    const namePrefixAr = typeof u.namePrefixAr === "string" ? u.namePrefixAr.trim().slice(0, 40) : "";
    const namePrefixEn = typeof u.namePrefixEn === "string" ? u.namePrefixEn.trim().slice(0, 40) : "";
    if (!codes.length || (Object.keys(updates).length === 1 && sizeStock === null && !namePrefixAr && !namePrefixEn)) return res.status(400).json({ success: false, message: "اختار منتجات وحاجة تعدلها." });
    const batch = db.batch();
    if (sizeStock === null && !namePrefixAr && !namePrefixEn) {
      codes.forEach((code) => batch.update(productsRef.doc(code), updates));
    } else {
      const snaps = await Promise.all(codes.map((code) => productsRef.doc(code).get()));
      snaps.forEach((snap, i) => {
        if (!snap.exists) return;
        const data = snap.data();
        const next = { ...updates };
        if (sizeStock !== null && Array.isArray(data.sizes) && data.sizes.length) {
          next.sizes = data.sizes.map((s) => ({ ...s, stock: sizeStock }));
          next.stock = sizeStock * data.sizes.length;
        }
        if (namePrefixAr && data.nameAr && !data.nameAr.startsWith(namePrefixAr)) next.nameAr = `${namePrefixAr} ${data.nameAr}`;
        if (namePrefixEn && data.name && !data.name.toLowerCase().startsWith(namePrefixEn.toLowerCase())) next.name = `${namePrefixEn} ${data.name}`;
        batch.update(productsRef.doc(codes[i]), next);
      });
    }
    await batch.commit();
    return res.status(200).json({ success: true, updated: codes.length });
  } catch (error) {
    console.error("Bulk Update Error:", error);
    return res.status(500).json({ success: false, message: "معرفتش أعدّل المنتجات." });
  }
});

// تعديل خصم مجموعة منتجات مرة واحدة - ADMIN
router.patch("/bulk-discount", verifyAdmin, async (req, res) => {
  clearProductCache();
  try {
    const codes = Array.isArray(req.body.productCodes) ? [...new Set(req.body.productCodes.map(String))].slice(0, 200) : [];
    const discount = Number(req.body.discount);
    if (!codes.length || !Number.isFinite(discount) || discount < 0 || discount > 100) {
      return res.status(400).json({ success: false, message: "اختار منتجات وحط خصم من 0 لـ 100." });
    }
    const batch = db.batch();
    codes.forEach((code) => batch.update(productsRef.doc(code), { discount, updatedAt: new Date().toISOString() }));
    await batch.commit();
    return res.status(200).json({ success: true, updated: codes.length, discount });
  } catch (error) {
    console.error("Bulk Discount Error:", error);
    return res.status(500).json({ success: false, message: "معرفتش أعدّل الخصم." });
  }
});

// صورة منتج واحدة - PUBLIC (بتتكاش في المتصفح)
router.get(["/:productCode/image", "/:productCode/image/:index"], async (req, res) => {
  try {
    const imageIndex = Math.max(0, parseInt(req.params.index, 10) || 0);
    const cacheKey = `${req.params.productCode}:${imageIndex}`;
    const cached = imageCache.get(cacheKey);
    if (cached) {
      res.set({ "Content-Type": cached.type, "Content-Length": cached.buffer.length, "Cache-Control": "public, max-age=604800, immutable" });
      return res.send(cached.buffer);
    }
    const doc = await productsRef.doc(req.params.productCode).get();
    const image = doc.exists
      ? sanitizeImages(doc.data().images, doc.data().image)[imageIndex]
      : null;
    if (!image || typeof image !== "string") return res.status(404).end();
    if (!image.startsWith("data:")) return res.redirect(image);
    const match = image.match(/^data:([^;]+);base64,(.*)$/s);
    if (!match) return res.status(404).end();
    const buffer = Buffer.from(match[2], "base64");
    if (imageCache.size < 300) imageCache.set(cacheKey, { type: match[1], buffer });
    res.set({
      "Content-Type": match[1],
      "Content-Length": buffer.length,
      "Cache-Control": "public, max-age=604800, immutable",
    });
    return res.send(buffer);
  } catch (error) {
    console.error("Get Product Image Error:", error);
    return res.status(500).end();
  }
});

// GET SINGLE PRODUCT - PUBLIC
router.get("/:productCode", async (req, res) => {
  try {
    const { productCode } = req.params;

    const productDoc = await productsRef.doc(productCode).get();

    if (!productDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const product = publicProduct(req, productDoc);

    if (!product.active) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    console.error("Get Single Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve product",
    });
  }
});

// UPDATE PRODUCT - ADMIN
router.patch("/:productCode", verifyAdmin, async (req, res) => {
  clearProductCache();
  try {
    const { productCode } = req.params;

    const allowedFields = [
      "name",
      "nameAr",
      "category",
      "categoryPath",
      "price",
      "discount",
      "stock",
      "image",
      "images",
      "description",
      "descriptionAr",
      "active",
      "isBestSeller",
      "isNew",
      "sizes",
      "sortOrder",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // لو اتبعت مسار تصنيف، لازم يكون موجود في الشجرة،
    // وcategory/subcategory بيتظبطوا منه تلقائيًا.
    if (
      updates.categoryPath !== undefined ||
      updates.category !== undefined
    ) {
      const validCategoryPath =
        validateCategoryPath(updates.categoryPath, await loadCategoryTree(db)) ||
        categoryPathFromLegacy(updates.category, await loadCategoryTree(db));

      if (!validCategoryPath) {
        return res.status(400).json({
          success: false,
          message: "Invalid category path",
        });
      }

      updates.category = validCategoryPath[0];
      updates.subcategory = validCategoryPath[1] || "";
      updates.categoryPath = validCategoryPath;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    if (updates.price !== undefined) {
      updates.price = Number(updates.price);

      if (!Number.isFinite(updates.price) || updates.price < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid price",
        });
      }
    }

    if (updates.discount !== undefined) {
      updates.discount = Number(updates.discount);

      if (
        !Number.isFinite(updates.discount) ||
        updates.discount < 0 ||
        updates.discount > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount must be between 0 and 100",
        });
      }
    }

    if (updates.stock !== undefined) {
      updates.stock = Number(updates.stock);

      if (!Number.isFinite(updates.stock) || updates.stock < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid stock",
        });
      }
    }

    for (const field of ["active", "isBestSeller", "isNew"]) {
      if (updates[field] !== undefined) {
        updates[field] = updates[field] === true;
      }
    }

    const productRef = productsRef.doc(productCode);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // المقاسات: لو اتبعتت لازم تكون سليمة، ولو المنتج له مقاسات
    // (جديدة أو موجودة أصلًا) السعر والمخزون بيتحسبوا منها دايمًا.
    if (updates.sizes !== undefined) {
      const sizesResult = validateSizes(updates.sizes);

      if (sizesResult.error) {
        return res.status(400).json({
          success: false,
          message: sizesResult.error,
        });
      }

      updates.sizes = sizesResult.sizes;
    }

    const effectiveSizes =
      updates.sizes !== undefined
        ? updates.sizes
        : Array.isArray(productDoc.data().sizes)
          ? productDoc.data().sizes
          : [];

    if (effectiveSizes.length > 0) {
      const derived = deriveFromSizes(effectiveSizes);
      updates.price = derived.price;
      updates.stock = derived.stock;
      if (updates.sizes === undefined) updates.sizes = effectiveSizes;
    }

    if (updates.images !== undefined || updates.image !== undefined) {
      const cleanImages = sanitizeImages(
        updates.images,
        updates.image !== undefined ? updates.image : productDoc.data().image
      );
      updates.images = cleanImages;
      updates.image = cleanImages[0] || "";
    }

    updates.updatedAt = new Date().toISOString();

    await productRef.update(updates);

    const updatedDoc = await productRef.get();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product: {
        ...updatedDoc.data(),
        productCode: updatedDoc.id,
      },
    });
  } catch (error) {
    console.error("Update Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update product",
    });
  }
});

// DELETE PRODUCT - ADMIN (PERMANENT DELETE)
router.delete("/:productCode", verifyAdmin, async (req, res) => {
  clearProductCache();
  try {
    const { productCode } = req.params;

    const productRef = productsRef.doc(productCode);
    const productDoc = await productRef.get();

    if (!productDoc.exists) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await productRef.delete();

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Delete Product Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete product",
    });
  }
});

module.exports = router;