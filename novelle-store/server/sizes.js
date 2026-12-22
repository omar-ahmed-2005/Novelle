// مقاسات المنتج (اختيارية): كل مقاس له سعر ومخزون لوحده.
// الشكل المخزن على المنتج: sizes: [{ id, label, price, stock }]
// المنتج من غير مقاسات (sizes فاضية أو مش موجودة) بيشتغل زي زمان
// بسعر ومخزون واحد على مستوى المنتج.

const MAX_SIZES = 20;
const SIZE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function slugifyLabel(label) {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "size";
}

// التحقق من المقاسات وتنظيفها.
// بيرجع { sizes } عند النجاح (مصفوفة فاضية = من غير مقاسات)،
// أو { error } برسالة عربية واضحة عند الخطأ.
function validateSizes(input) {
  if (input === undefined || input === null) {
    return { sizes: [] };
  }

  if (!Array.isArray(input)) {
    return { error: "المقاسات لازم تكون قائمة." };
  }

  if (input.length > MAX_SIZES) {
    return { error: `أقصى عدد مقاسات للمنتج الواحد هو ${MAX_SIZES}.` };
  }

  const sizes = [];
  const seenLabels = new Set();
  const seenIds = new Set();

  for (const entry of input) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      return { error: "فيه مقاس بياناته مش سليمة." };
    }

    const label =
      typeof entry.label === "string" ? entry.label.trim() : "";

    if (!label || label.length > 40) {
      return { error: "كل مقاس لازم يكون له اسم (زي 20×30)." };
    }

    const labelKey = label.toLowerCase();
    if (seenLabels.has(labelKey)) {
      return { error: `المقاس "${label}" مكرر، كل مقاس يظهر مرة واحدة.` };
    }
    seenLabels.add(labelKey);

    const price = Number(entry.price);
    if (!Number.isFinite(price) || price < 0) {
      return { error: `سعر المقاس "${label}" مش سليم.` };
    }

    const stock = Number(entry.stock);
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return { error: `مخزون المقاس "${label}" لازم يكون رقم صحيح صفر أو أكتر.` };
    }

    let id =
      typeof entry.id === "string" && SIZE_ID_PATTERN.test(entry.id)
        ? entry.id
        : null;

    if (!id) {
      // توليد id ثابت من الاسم لو مش مبعوت (الدashboard بيبعت id وبيحافظ عليه عند التعديل)
      const base = slugifyLabel(label);
      id = base;
      let counter = 2;
      while (seenIds.has(id)) {
        id = `${base}-${counter}`;
        counter += 1;
      }
    }

    if (seenIds.has(id)) {
      return { error: "فيه مقاسين بنفس المعرف، عدّل المقاسات وحاول تاني." };
    }
    seenIds.add(id);

    sizes.push({ id, label, price, stock });
  }

  return { sizes };
}

function hasSizes(product) {
  return Array.isArray(product?.sizes) && product.sizes.length > 0;
}

// سعر ومخزون المنتج ككل لما يكون له مقاسات:
// السعر = أقل سعر مقاس (للعرض "يبدأ من")، المخزون = مجموع مخزون المقاسات.
function deriveFromSizes(sizes) {
  return {
    price: Math.min(...sizes.map((size) => Number(size.price) || 0)),
    stock: sizes.reduce(
      (total, size) => total + (Number(size.stock) || 0),
      0
    ),
  };
}

// تجميع سطور الطلب المكررة لنفس المنتج + نفس المقاس قبل فحص المخزون.
function mergeOrderItems(items) {
  const merged = new Map();

  for (const item of items) {
    const productCode = item?.productCode || item?.id;
    const quantity = Number(item?.quantity);
    const sizeId =
      item?.sizeId === undefined || item?.sizeId === null || item?.sizeId === ""
        ? null
        : item.sizeId;

    if (
      typeof productCode !== "string" ||
      !/^NVL-\d{4}$/.test(productCode) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100 ||
      (sizeId !== null &&
        (typeof sizeId !== "string" || !SIZE_ID_PATTERN.test(sizeId)))
    ) {
      return null;
    }

    const key = `${productCode}__${sizeId || ""}`;
    const existing = merged.get(key);

    if (existing) {
      existing.quantity += quantity;
    } else {
      merged.set(key, { productCode, sizeId, quantity });
    }
  }

  for (const line of merged.values()) {
    if (line.quantity > 100) return null;
  }

  return [...merged.values()];
}

// تطبيق تغيير مخزون على منتج واحد لعدة سطور (خصم عند الطلب أو إرجاع عند الإلغاء).
// deltaSign: -1 للخصم، +1 للإرجاع.
// بيرجع { ok: true, sizes, stock } بالحالة الجديدة، أو { ok: false, reason, sizeId }
// لو المخزون مش مكفي أو المقاس مش موجود.
// سطر من غير مقاس على منتج بقى له مقاسات (طلب قديم قبل المقاسات) بيتم تجاهله
// في الإرجاع عشان ما نزودش مخزون مقاس غلط، وبيفشل في الخصم لو المقاس مطلوب.
function applyStockDelta(product, lines, deltaSign) {
  const sizes = hasSizes(product)
    ? product.sizes.map((size) => ({ ...size }))
    : null;

  let stock = Number(product?.stock ?? 0);
  if (!Number.isFinite(stock)) stock = 0;

  for (const line of lines) {
    const quantity = Number(line.quantity || 0);
    if (!Number.isInteger(quantity) || quantity < 1) continue;

    if (sizes) {
      if (!line.sizeId) {
        if (deltaSign < 0) {
          return { ok: false, reason: "SIZE_REQUIRED", sizeId: null };
        }
        continue;
      }

      const size = sizes.find((entry) => entry.id === line.sizeId);

      if (!size) {
        if (deltaSign < 0) {
          return { ok: false, reason: "SIZE_NOT_FOUND", sizeId: line.sizeId };
        }
        // المقاس اتشال من المنتج بعد الطلب: ما نرجعش مخزون لمقاس مش موجود
        continue;
      }

      const sizeStock = Number(size.stock ?? 0);
      const nextStock = sizeStock + deltaSign * quantity;

      if (nextStock < 0) {
        return {
          ok: false,
          reason: "INSUFFICIENT_STOCK",
          sizeId: line.sizeId,
          available: Math.max(0, Math.floor(sizeStock)),
        };
      }

      size.stock = nextStock;
    } else {
      if (line.sizeId && deltaSign < 0) {
        return { ok: false, reason: "SIZE_NOT_FOUND", sizeId: line.sizeId };
      }

      const nextStock = stock + deltaSign * quantity;

      if (nextStock < 0) {
        return {
          ok: false,
          reason: "INSUFFICIENT_STOCK",
          sizeId: null,
          available: Math.max(0, Math.floor(stock)),
        };
      }

      stock = nextStock;
    }
  }

  if (sizes) {
    stock = deriveFromSizes(sizes).stock;
  }

  return { ok: true, sizes, stock };
}

module.exports = {
  MAX_SIZES,
  SIZE_ID_PATTERN,
  validateSizes,
  hasSizes,
  deriveFromSizes,
  mergeOrderItems,
  applyStockDelta,
};
