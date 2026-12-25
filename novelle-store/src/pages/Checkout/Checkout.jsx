import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import {
  ShoppingBag,
  User,
  MapPin,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Truck,
  Clock,
  Wallet,
} from "lucide-react";

import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";

import "./Checkout.css";

import { API_BASE } from "../../config/api";
import { useAuth } from "../../context/auth-context";

const API_URL = `${API_BASE}/api`;
const WHATSAPP_NUMBER = "201222638586";
const DEPOSIT_AMOUNT = 100;

// GOVERNORATE ARABIC NAMES
const governorateNames = {
  Cairo: "القاهرة",
  Giza: "الجيزة",
  Alexandria: "الإسكندرية",
  Sharqia: "الشرقية",
  Dakahlia: "الدقهلية",
  Qalyubia: "القليوبية",
  Gharbia: "الغربية",
  Monufia: "المنوفية",
  Beheira: "البحيرة",
  "Kafr El Sheikh": "كفر الشيخ",
  Damietta: "دمياط",
  "Port Said": "بورسعيد",
  Ismailia: "الإسماعيلية",
  Suez: "السويس",
  Fayoum: "الفيوم",
  "Beni Suef": "بني سويف",
  Minya: "المنيا",
  Asyut: "أسيوط",
  Sohag: "سوهاج",
  Qena: "قنا",
  Luxor: "الأقصر",
  Aswan: "أسوان",
  "Red Sea": "البحر الأحمر",
  "New Valley": "الوادي الجديد",
  Matrouh: "مطروح",
  "North Sinai": "شمال سيناء",
  "South Sinai": "جنوب سيناء",
};

function Checkout() {
  const { language } = useLanguage();

  const {
    cartItems,
    cartCount,
    cartTotal,
    appliedCoupon,
    couponDiscount,
    finalTotal,
    clearCart,
  } = useCart();

  const isArabic = language === "AR";
  const { user, profile } = useAuth();

  // CUSTOMER FORM
  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    governorate: "",
    city: "",
    address: "",
    notes: "",
  });

  // SHIPPING
  const [shippingZones, setShippingZones] = useState([]);
  const [shippingLoading, setShippingLoading] = useState(true);
  const [shippingError, setShippingError] = useState("");

  // ORDER
  const [paymentMethod] = useState("cod");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");

  // مفتاح عدم تكرار الطلب: بيتولد مرة واحدة لجلسة الشراء دي
  // وبيتعاد استخدامه لو العميل داس مرتين أو الشبكة قطعت وحاول تاني،
  // فالسيرفر بيرجع نفس الطلب بدل ما يعمل طلب مكرر.
  const [idempotencyKey, setIdempotencyKey] = useState(() => {
    try {
      const saved = sessionStorage.getItem("novelle-checkout-key");
      if (saved) return saved;
      const key =
        window.crypto?.randomUUID?.() ||
        `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
      sessionStorage.setItem("novelle-checkout-key", key);
      return key;
    } catch {
      return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }
  });

  // تعبئة بيانات العميل المسجل تلقائيًا
  const [prefilledUid, setPrefilledUid] = useState(null);
  if (profile && prefilledUid !== profile.uid) {
    setPrefilledUid(profile.uid);
    setFormData((prev) => ({
      ...prev,
      fullName: prev.fullName || profile.name || "",
      phone: prev.phone || profile.phone || "",
      email: prev.email || profile.email || "",
      governorate: prev.governorate || profile.governorate || "",
      address: prev.address || profile.address || "",
    }));
  }

  // =========================
  // FETCH SHIPPING ZONES
  // =========================

  useEffect(() => {
    const fetchShippingZones = async () => {
      try {
        setShippingLoading(true);
        setShippingError("");

        const response = await fetch(`${API_URL}/shipping`);

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Failed to load shipping zones"
          );
        }

        const activeZones = (data.zones || []).filter(
          (zone) => zone.active === true
        );

        setShippingZones(activeZones);
      } catch (error) {
        console.error("Shipping Zones Error:", error);

        setShippingError(
          isArabic
            ? "تعذر تحميل مناطق الشحن. حاول تحديث الصفحة."
            : "Unable to load shipping zones. Please refresh the page."
        );
      } finally {
        setShippingLoading(false);
      }
    };

    fetchShippingZones();
  }, [isArabic]);

  // =========================
  // SELECTED SHIPPING ZONE
  // =========================

  const selectedShippingZone = useMemo(() => {
    return shippingZones.find(
      (zone) =>
        zone.governorate === formData.governorate
    ) || null;
  }, [shippingZones, formData.governorate]);

  const shippingCost = selectedShippingZone
    ? Number(selectedShippingZone.cost || 0)
    : 0;

  const deliveryDays = selectedShippingZone
    ? Number(selectedShippingZone.deliveryDays || 0)
    : 0;

  // =========================
  // PRICE CALCULATIONS
  // =========================

  const productsTotal = Number(
    Math.max(0, Number(finalTotal || 0)).toFixed(2)
  );

  const estimatedTotal = Number(
    (productsTotal + shippingCost).toFixed(2)
  );

  const estimatedDeposit = Math.min(
    DEPOSIT_AMOUNT,
    estimatedTotal
  );

  const estimatedRemaining = Number(
    Math.max(0, estimatedTotal - estimatedDeposit).toFixed(2)
  );

  // =========================
  // FORMAT PRICE
  // =========================

  const formatPrice = (price) =>
    `${Number(price || 0).toFixed(2)} ${
      isArabic ? "ج.م" : "EGP"
    }`;

  // =========================
  // HANDLE INPUTS
  // =========================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setOrderError("");
  };

  // =========================
  // WHATSAPP MESSAGE
  // =========================

  const createWhatsAppMessage = (result) => {
    const orderItems = (result.items || []).map((item, index) => {
      return (
        `${index + 1}. ${item.nameAr || item.name || item.productCode}\n` +
        `الكود: ${item.productCode}\n` +
        (item.sizeLabel ? `المقاس: ${item.sizeLabel}\n` : "") +
        (item.type === "custom-frame" ? "ده برواز بصورة العميل، الصورة مرفقة في الطلب على الموقع.\n" : "") +
        `الكمية: ${item.quantity}\n` +
        `السعر: ${formatPrice(item.price)}\n` +
        `الإجمالي: ${formatPrice(item.total)}`
      );
    });

    const message = `
أهلًا NOVELLE!

أنا عملت طلب جديد.

بيانات الطلب
رقم الطلب: ${result.orderId}

بيانات العميل
الاسم: ${formData.fullName}
رقم التليفون: ${formData.phone}
الإيميل: ${formData.email || "مش مكتوب"}

عنوان الشحن
المحافظة: ${governorateNames[formData.governorate] || formData.governorate}
المدينة: ${formData.city}
العنوان: ${formData.address}

المنتجات
${orderItems.join("\n\n")}

ملخص الدفع
المجموع: ${formatPrice(result.subtotal)}
خصم الكوبون: ${formatPrice(result.couponDiscount)}
الشحن: ${formatPrice(result.shippingCost)}
مدة التوصيل: ${result.deliveryDays} أيام

الإجمالي النهائي: ${formatPrice(result.total)}

العربون المطلوب: ${formatPrice(result.depositAmount)}
المبلغ المتبقي: ${formatPrice(result.remainingAmount)}

حالة العربون: في انتظار التأكيد

${formData.notes ? `ملاحظات إضافية: ${formData.notes}` : ""}

من فضلك تواصل معايا لتأكيد الطلب ودفع العربون.

شكرًا!
NOVELLE
    `.trim();

    return message;
  };

  // =========================
  // SUBMIT ORDER
  // =========================

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (cartItems.length === 0 || isSubmitting) return;

    setOrderError("");

    // CHECK SHIPPING LOADING
    if (shippingLoading) {
      setOrderError(
        isArabic
          ? "انتظر حتى يتم تحميل بيانات الشحن."
          : "Please wait until shipping information is loaded."
      );

      return;
    }

    // CHECK SHIPPING ZONES
    if (shippingZones.length === 0) {
      setOrderError(
        isArabic
          ? "لا توجد محافظ متاحة للشحن حاليًا."
          : "There are no available shipping zones currently."
      );

      return;
    }

    // CHECK SELECTED GOVERNORATE
    if (!selectedShippingZone) {
      setOrderError(
        isArabic
          ? "من فضلك اختر محافظة متاحة للشحن."
          : "Please select an available governorate."
      );

      return;
    }

    // VALIDATE PRODUCT CODES
    const invalidProduct = cartItems.some((item) => {
      if (item.type === "custom-frame") {
        return !item.customImage || !item.sizeLabel;
      }
      if (item.type === "collection" || item.collectionId) {
        return typeof item.collectionId !== "string" || !item.collectionId;
      }
      const productCode = item.productCode || item.id;

      return (
        typeof productCode !== "string" ||
        !/^NVL-\d{4}$/.test(productCode)
      );
    });

    if (invalidProduct) {
      setOrderError(
        isArabic
          ? "يوجد منتج ببيانات غير صحيحة. احذف المنتج وأضفه مرة أخرى."
          : "One or more products have invalid information."
      );

      return;
    }

    setIsSubmitting(true);

    // OPEN WINDOW BEFORE FETCH TO AVOID POPUP BLOCKING
    const whatsappWindow = window.open("about:blank", "_blank");

    try {
      // ORDER DATA
      const orderData = {
        customer: {
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim(),
          governorate: formData.governorate,
          city: formData.city.trim(),
          address: formData.address.trim(),
        },

        items: cartItems.map((item) =>
          item.type === "custom-frame"
            ? {
                type: "custom-frame",
                sizeLabel: item.sizeLabel,
                customImage: item.customImage,
                quantity: Number(item.quantity),
              }
            : item.type === "collection" || item.collectionId
            ? {
                type: "collection",
                collectionId: item.collectionId,
                quantity: Number(item.quantity),
              }
            : {
                productCode: item.productCode || item.id,
                sizeId: item.sizeId || null,
                quantity: Number(item.quantity),
              }
        ),

        paymentMethod,

        notes: formData.notes.trim(),

        couponCode: appliedCoupon?.code || null,

        idempotencyKey,
      };

      // SEND ORDER (مع توكن الحساب لو مسجل، عشان الطلب يتربط ببروفايله)
      const authToken = user ? await user.getIdToken().catch(() => null) : null;
      const response = await fetch(`${API_URL}/orders`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },

        body: JSON.stringify(orderData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to create order"
        );
      }

      // BUILD WHATSAPP URL
      const message = createWhatsAppMessage(result);

      const whatsappURL =
        `https://wa.me/${WHATSAPP_NUMBER}?text=` +
        encodeURIComponent(message);

      // CLEAR CART AFTER SUCCESS
      clearCart();

      // الطلب الجاي لازم يكون بمفتاح جديد
      try {
        sessionStorage.removeItem("novelle-checkout-key");
      } catch {
        // تجاهل
      }
      setIdempotencyKey(
        window.crypto?.randomUUID?.() ||
          `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
      );

      // OPEN WHATSAPP
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.location.href = whatsappURL;
      } else {
        window.location.href = whatsappURL;
      }

      // SUCCESS MESSAGE
      alert(
        isArabic
          ? `تم تسجيل طلبك بنجاح.\nرقم الطلب: ${result.orderId}\nالإجمالي: ${formatPrice(result.total)}\nالعربون المطلوب: ${formatPrice(result.depositAmount)}\nالمتبقي: ${formatPrice(result.remainingAmount)}\n\nسيتم فتح واتساب لاستكمال تأكيد الطلب.`
          : `Your order was created successfully.\nOrder ID: ${result.orderId}\nTotal: ${formatPrice(result.total)}\nRequired Deposit: ${formatPrice(result.depositAmount)}\nRemaining: ${formatPrice(result.remainingAmount)}\n\nWhatsApp will open to complete your order confirmation.`
      );

    } catch (error) {
      console.error("Checkout Error:", error);

      // CLOSE EMPTY WHATSAPP WINDOW
      if (whatsappWindow && !whatsappWindow.closed) {
        whatsappWindow.close();
      }

      setOrderError(
        error.message ||
          (isArabic
            ? "حدثت مشكلة أثناء تسجيل الطلب."
            : "Something went wrong while creating your order.")
      );

    } finally {
      setIsSubmitting(false);
    }
  };

  // =========================
  // EMPTY CART
  // =========================

  if (cartItems.length === 0) {
    return (
      <main className="checkout-page">
        <div className="checkout-empty">
          <ShoppingBag size={45} />

          <h2>
            {isArabic ? "سلة التسوق فارغة" : "Your Cart Is Empty"}
          </h2>

          <p>
            {isArabic
              ? "أضف بعض المنتجات قبل إتمام الطلب."
              : "Add some products before proceeding to checkout."}
          </p>

          <Link to="/shop">
            {isArabic ? "العودة للمتجر" : "Back to Shop"}
          </Link>
        </div>
      </main>
    );
  }

  // =========================
  // CHECKOUT PAGE
  // =========================

  return (
    <main className="checkout-page">

      {/* HEADER */}

      <div className="checkout-header">
        <span>
          {isArabic
            ? "خطوة أخيرة للحصول على منتجاتك"
            : "ALMOST YOURS"}
        </span>

        <h1>
          {isArabic ? "إتمام الطلب" : "Checkout"}
        </h1>

        <p>
          {isArabic
            ? "أدخل بياناتك لإتمام طلبك من NOVELLE."
            : "Enter your details to complete your NOVELLE order."}
        </p>
      </div>

      <form
        className="checkout-layout"
        onSubmit={handleSubmit}
      >

        {/* CUSTOMER INFORMATION */}

        <div className="checkout-main">

          <section className="checkout-section">

            <div className="checkout-section-title">
              <User size={19} />

              <h2>
                {isArabic
                  ? "بيانات العميل"
                  : "Customer Information"}
              </h2>
            </div>

            <div className="checkout-fields">

              <div className="checkout-field">
                <label>
                  {isArabic ? "الاسم بالكامل" : "Full Name"}
                </label>

                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder={
                    isArabic
                      ? "اكتب اسمك بالكامل"
                      : "Enter your full name"
                  }
                  required
                />
              </div>

              <div className="checkout-field">
                <label>
                  {isArabic ? "رقم الموبايل" : "Phone Number"}
                </label>

                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="01XXXXXXXXX"
                  pattern="01[0-9]{9}"
                  title="Enter a valid Egyptian mobile number"
                  dir="ltr"
                  required
                />
              </div>

              <div className="checkout-field full-width">
                <label>
                  {isArabic
                    ? "البريد الإلكتروني"
                    : "Email Address"}
                </label>

                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="example@email.com"
                />
              </div>

            </div>
          </section>

          {/* SHIPPING INFORMATION */}

          <section className="checkout-section">

            <div className="checkout-section-title">
              <MapPin size={19} />

              <h2>
                {isArabic
                  ? "عنوان التوصيل"
                  : "Shipping Address"}
              </h2>
            </div>

            <div className="checkout-fields">

              <div className="checkout-field">

                <label>
                  {isArabic ? "المحافظة" : "Governorate"}
                </label>

                <select
                  name="governorate"
                  value={formData.governorate}
                  onChange={handleChange}
                  required
                  disabled={shippingLoading || shippingZones.length === 0}
                >

                  <option value="">
                    {shippingLoading
                      ? isArabic
                        ? "جارٍ تحميل المحافظ..."
                        : "Loading governorates..."
                      : isArabic
                        ? "اختر المحافظة"
                        : "Select Governorate"}
                  </option>

                  {shippingZones.map((zone) => (
                    <option
                      key={zone.id}
                      value={zone.governorate}
                    >
                      {isArabic
                        ? governorateNames[zone.governorate] ||
                          zone.governorate
                        : zone.governorate}
                    </option>
                  ))}

                </select>

                {shippingError && (
                  <small style={{ color: "#e45b5b" }}>
                    {shippingError}
                  </small>
                )}

                {!shippingLoading &&
                  shippingZones.length === 0 &&
                  !shippingError && (
                    <small style={{ color: "#e45b5b" }}>
                      {isArabic
                        ? "لا توجد مناطق شحن متاحة حاليًا."
                        : "No shipping zones are available."}
                    </small>
                  )}

              </div>

              <div className="checkout-field">

                <label>
                  {isArabic
                    ? "المدينة / المركز"
                    : "City / District"}
                </label>

                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  placeholder={
                    isArabic
                      ? "المدينة أو المركز"
                      : "City or District"
                  }
                  required
                />

              </div>

              <div className="checkout-field full-width">

                <label>
                  {isArabic
                    ? "العنوان بالتفصيل"
                    : "Full Address"}
                </label>

                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder={
                    isArabic
                      ? "اسم الشارع، رقم المنزل، الدور، علامة مميزة..."
                      : "Street, building number, floor, landmark..."
                  }
                  rows="4"
                  required
                />

              </div>

              <div className="checkout-field full-width">

                <label>
                  {isArabic
                    ? "ملاحظات إضافية (اختياري)"
                    : "Additional Notes (Optional)"}
                </label>

                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  placeholder={
                    isArabic
                      ? "أي تعليمات إضافية للتوصيل..."
                      : "Any additional delivery instructions..."
                  }
                  rows="3"
                />

              </div>

            </div>

            {/* SHIPPING INFORMATION PREVIEW */}

            {selectedShippingZone && (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  borderRadius: 9,
                  background: "rgba(120, 70, 80, 0.10)",
                  border: "1px solid rgba(180, 120, 135, 0.25)",
                }}
              >

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <span>
                    <Truck
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 7,
                      }}
                    />

                    {isArabic ? "تكلفة الشحن" : "Shipping Cost"}
                  </span>

                  <strong>
                    {formatPrice(shippingCost)}
                  </strong>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <span>
                    <Clock
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 7,
                      }}
                    />

                    {isArabic
                      ? "مدة التوصيل المتوقعة"
                      : "Estimated Delivery"}
                  </span>

                  <strong>
                    {isArabic
                      ? `${deliveryDays} أيام`
                      : `${deliveryDays} days`}
                  </strong>
                </div>

                {selectedShippingZone.notes && (
                  <p
                    style={{
                      margin: "12px 0 0",
                      color: "#999",
                      fontSize: 12,
                    }}
                  >
                    {selectedShippingZone.notes}
                  </p>
                )}

              </div>
            )}

          </section>

          {/* PAYMENT */}

          <section className="checkout-section">

            <div className="checkout-section-title">
              <ShoppingBag size={19} />

              <h2>
                {isArabic ? "طريقة الدفع" : "Payment Method"}
              </h2>
            </div>

            <label className="payment-option">

              <input
                type="radio"
                name="payment"
                value="cod"
                checked={paymentMethod === "cod"}
                readOnly
              />

              <div>

                <strong>
                  {isArabic
                    ? "الدفع عند الاستلام"
                    : "Cash on Delivery"}
                </strong>

                <p>
                  {isArabic
                    ? "ادفع العربون أولًا، ثم باقي قيمة الطلب عند الاستلام."
                    : "Pay the deposit first, then the remaining amount on delivery."}
                </p>

              </div>

            </label>

            {/* DEPOSIT INFORMATION */}

            <div
              style={{
                marginTop: 18,
                padding: 16,
                borderRadius: 9,
                background: "rgba(120, 70, 80, 0.10)",
                border: "1px solid rgba(180, 120, 135, 0.25)",
              }}
            >

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <Wallet size={20} />

                <strong>
                  {isArabic
                    ? "نظام العربون"
                    : "Deposit Information"}
                </strong>
              </div>

              <p style={{ margin: 0, lineHeight: 1.8 }}>
                {isArabic
                  ? "العربون المطلوب 100 جنيه لكل طلب، ويتم تأكيد استلامه من خلال التواصل مع فريق NOVELLE على واتساب."
                  : "A 100 EGP deposit is required per order. The deposit will be confirmed by the NOVELLE team through WhatsApp."}
              </p>

              <p
                style={{
                  marginBottom: 0,
                  color: "#c17b88",
                  fontSize: 12,
                }}
              >
                {isArabic
                  ? "لن يتم اعتبار العربون مدفوعًا إلا بعد تأكيد استلامه."
                  : "The deposit will not be considered paid until its receipt is confirmed."}
              </p>

            </div>

          </section>

        </div>

        {/* ORDER SUMMARY */}

        <aside className="checkout-summary">

          <h2>
            {isArabic ? "ملخص طلبك" : "Your Order"}
          </h2>

          <div className="checkout-products">

            {cartItems.map((item) => (
              <div
                className="checkout-product"
                key={item.cartKey || item.productCode || item.id}
              >

                <img
                  src={item.image}
                  alt={isArabic ? item.nameAr : item.name}
                />

                <div className="checkout-product-info">

                  <strong>
                    {isArabic ? item.nameAr : item.name}
                  </strong>

                  <span dir="ltr">
                    {item.productCode || item.id}
                  </span>

                  {item.sizeLabel && (
                    <small>
                      {isArabic ? "المقاس:" : "Size:"} {item.sizeLabel}
                    </small>
                  )}

                  <small>
                    {isArabic ? "الكمية:" : "Qty:"} {item.quantity}
                  </small>

                </div>

                <strong className="checkout-product-price">
                  {formatPrice(item.price * item.quantity)}
                </strong>

              </div>
            ))}

          </div>

          <div className="checkout-summary-divider" />

          {/* ITEM COUNT */}

          <div className="checkout-summary-row">
            <span>
              {isArabic ? "عدد المنتجات" : "Items"}
            </span>

            <span>{cartCount}</span>
          </div>

          {/* SUBTOTAL */}

          <div className="checkout-summary-row">
            <span>
              {isArabic ? "الإجمالي الفرعي" : "Subtotal"}
            </span>

            <span>{formatPrice(cartTotal)}</span>
          </div>

          {/* COUPON */}

          {appliedCoupon && (
            <div className="checkout-summary-row">

              <span>
                {isArabic
                  ? `كود الخصم (${appliedCoupon.code})`
                  : `Coupon (${appliedCoupon.code})`}
              </span>

              <strong style={{ color: "#269b68" }}>
                - {formatPrice(couponDiscount)}
              </strong>

            </div>
          )}

          {/* SHIPPING */}

          <div className="checkout-summary-row">

            <span>
              {isArabic ? "الشحن" : "Shipping"}
            </span>

            <span>
              {selectedShippingZone
                ? formatPrice(shippingCost)
                : shippingLoading
                  ? isArabic
                    ? "جارٍ التحميل..."
                    : "Loading..."
                  : isArabic
                    ? "اختر المحافظة"
                    : "Select Governorate"}
            </span>

          </div>

          <div className="checkout-summary-divider" />

          {/* FINAL TOTAL */}

          <div className="checkout-final-total">

            <span>
              {isArabic ? "الإجمالي النهائي" : "Final Total"}
            </span>

            <strong>
              {formatPrice(estimatedTotal)}
            </strong>

          </div>

          {/* DEPOSIT */}

          <div className="checkout-summary-row">

            <span>
              {isArabic ? "العربون المطلوب" : "Required Deposit"}
            </span>

            <strong>
              {formatPrice(estimatedDeposit)}
            </strong>

          </div>

          {/* REMAINING */}

          <div className="checkout-summary-row">

            <span>
              {isArabic ? "المتبقي عند الاستلام" : "Remaining on Delivery"}
            </span>

            <strong>
              {formatPrice(estimatedRemaining)}
            </strong>

          </div>

          <div className="checkout-summary-divider" />

          {/* ERROR MESSAGE */}

          {orderError && (
            <div
              style={{
                color: "#e45b5b",
                background: "rgba(228, 91, 91, 0.10)",
                padding: 12,
                borderRadius: 7,
                fontSize: 13,
                marginBottom: 15,
                lineHeight: 1.6,
              }}
            >
              {orderError}
            </div>
          )}

          {/* PLACE ORDER */}

          <button
            type="submit"
            className="place-order-button"
            disabled={
              isSubmitting ||
              shippingLoading ||
              !selectedShippingZone ||
              shippingZones.length === 0
            }
          >

            {isSubmitting
              ? isArabic
                ? "جارٍ تسجيل الطلب..."
                : "PROCESSING..."
              : isArabic
                ? "تأكيد الطلب"
                : "PLACE ORDER"}

            {!isSubmitting && (
              isArabic
                ? <ArrowLeft size={18} />
                : <ArrowRight size={18} />
            )}

          </button>

          <p className="checkout-secure-note">
            {isArabic
              ? "بعد تسجيل الطلب سيتم فتح واتساب للتواصل مع فريق NOVELLE واستكمال تأكيد الطلب."
              : "After placing your order, WhatsApp will open to contact the NOVELLE team and complete your confirmation."}
          </p>

        </aside>

      </form>

    </main>
  );
}

export default Checkout;