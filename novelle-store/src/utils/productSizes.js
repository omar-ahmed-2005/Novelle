// مساعدات مقاسات المنتج في الواجهة.
// المنتج اللي له مقاسات: sizes: [{ id, label, price, stock }]
// وكل مقاس بسعره ومخزونه. من غير مقاسات المنتج بيشتغل زي زمان.

export function getSizes(product) {
  if (!Array.isArray(product?.sizes)) return [];
  return product.sizes.filter(
    (size) => size && size.id && typeof size.label === "string"
  );
}

export function hasSizes(product) {
  return getSizes(product).length > 0;
}

// أسعار المقاسات مختلفة عن بعض؟ (للعرض "يبدأ من")
export function sizePricesVary(product) {
  const prices = getSizes(product).map((size) => Number(size.price) || 0);
  return prices.length > 1 && Math.min(...prices) !== Math.max(...prices);
}

// إجمالي مخزون المقاسات — المنتج نافد بس لو كل المقاسات صفر
export function totalSizeStock(product) {
  return getSizes(product).reduce(
    (total, size) => total + Math.max(0, Number(size.stock) || 0),
    0
  );
}

export function isProductOutOfStock(product) {
  if (hasSizes(product)) return totalSizeStock(product) < 1;
  const stock = Number(product?.stock ?? 0);
  return !Number.isFinite(stock) || stock < 1;
}

// هوية سطر السلة: نفس المنتج بمقاسين مختلفين = سطرين مختلفين
export function cartLineKey(productId, sizeId) {
  return `${productId}__${sizeId || ""}`;
}
