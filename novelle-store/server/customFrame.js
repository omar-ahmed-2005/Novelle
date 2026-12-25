// برواز بصورة العميل: الأسعار ثابتة في السيرفر، العميل بيختار المقاس بس.
// خصم 40% زي باقي المتجر.
const CUSTOM_FRAME_SIZES = {
  "20*15": 200,
  "30*20": 300,
  "40*30": 400,
};
const CUSTOM_FRAME_DISCOUNT = 40;
const MAX_CUSTOM_IMAGE_LENGTH = 900000; // ~675KB صورة، كفاية للطباعة بعد الضغط

function priceCustomFrame(sizeLabel, quantity) {
  const originalPrice = CUSTOM_FRAME_SIZES[sizeLabel];
  if (!originalPrice) return null;
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 20) return null;
  const price = Number((originalPrice * (1 - CUSTOM_FRAME_DISCOUNT / 100)).toFixed(2));
  return {
    originalPrice,
    discount: CUSTOM_FRAME_DISCOUNT,
    price,
    quantity: qty,
    total: Number((price * qty).toFixed(2)),
  };
}

function isValidCustomImage(image) {
  return (
    typeof image === "string" &&
    image.length > 100 &&
    image.length <= MAX_CUSTOM_IMAGE_LENGTH &&
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)
  );
}

module.exports = {
  CUSTOM_FRAME_SIZES,
  CUSTOM_FRAME_DISCOUNT,
  MAX_CUSTOM_IMAGE_LENGTH,
  priceCustomFrame,
  isValidCustomImage,
};
