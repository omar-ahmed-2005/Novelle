import { useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { storeInfo } from "../../config/storeInfo";
import { API_BASE } from "../../config/api";
import "./Info.css";
import { useSite } from "../../hooks/useSite";

function CustomText({ text }) {
  if (!text) return null;
  return <>{text.split(/\n+/).filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}</>;
}

function InfoShell({ subtitleAr, subtitleEn, titleAr, titleEn, children }) {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <main className="info-page">
      <section className="info-hero">
        <span className="info-subtitle">
          {isArabic ? subtitleAr : subtitleEn}
        </span>
        <h1>{isArabic ? titleAr : titleEn}</h1>
      </section>
      <section className="info-content">{children}</section>
    </main>
  );
}

export function Contact() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  return (
    <InfoShell
      subtitleAr="إحنا هنا عشانك"
      subtitleEn="WE ARE HERE FOR YOU"
      titleAr="تواصل معنا"
      titleEn="Contact Us"
    >
      <p>
        {isArabic
          ? "عندك سؤال عن منتج أو طلب؟ كلّمنا بأي طريقة من دول وهنرد عليك في أسرع وقت."
          : "Questions about a product or an order? Reach us any of these ways and we will reply as soon as possible."}
      </p>

      <div className="info-cards">
        <div className="info-card">
          <h3>{isArabic ? "التليفون" : "Phone"}</h3>
          <p dir="ltr">{storeInfo.phone}</p>
        </div>

        {storeInfo.whatsapp && (
          <div className="info-card">
            <h3>WhatsApp</h3>
            <p>
              <a
                href={`https://wa.me/${storeInfo.whatsapp}`}
                target="_blank"
                rel="noreferrer"
              >
                {isArabic ? "كلّمنا واتساب" : "Chat on WhatsApp"}
              </a>
            </p>
          </div>
        )}

        <div className="info-card">
          <h3>{isArabic ? "الإيميل" : "Email"}</h3>
          <p dir="ltr">{storeInfo.email}</p>
        </div>

        <div className="info-card">
          <h3>Facebook / Instagram</h3>
          <p>
            <a href={storeInfo.facebook} target="_blank" rel="noreferrer">Facebook</a>
            {" · "}
            <a href={storeInfo.instagram} target="_blank" rel="noreferrer">Instagram</a>
            {" · "}
            <a href={storeInfo.whatsappChannel} target="_blank" rel="noreferrer">
              {isArabic ? "قناة الواتساب" : "WhatsApp Channel"}
            </a>
          </p>
        </div>

        <div className="info-card">
          <h3>{isArabic ? "مواعيد خدمة العملاء" : "Customer Service Hours"}</h3>
          <p>{isArabic ? storeInfo.workingHoursAr : storeInfo.workingHoursEn}</p>
        </div>
      </div>

      <p>
        {isArabic ? (
          <>
            عاوز تعرف طلبك وصل لفين؟ جرّب صفحة{" "}
            <Link to="/track-order">تتبع الطلب</Link>.
          </>
        ) : (
          <>
            Want to know where your order is? Try the{" "}
            <Link to="/track-order">Track Order</Link> page.
          </>
        )}
      </p>
    </InfoShell>
  );
}

export function Shipping() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const site = useSite();

  return (
    <InfoShell
      subtitleAr="التوصيل لباب البيت"
      subtitleEn="DELIVERED TO YOUR DOOR"
      titleAr="سياسة الشحن"
      titleEn="Shipping Policy"
    >
      {isArabic && site?.shippingTextAr ? <CustomText text={site.shippingTextAr} /> : isArabic ? (
        <>
          <h2>مدة الشحن</h2>
          <p>
            بنوصّل لكل محافظات مصر خلال {storeInfo.shippingDaysAr}. المدة
            بتبدأ من تأكيد الطلب، وممكن تزيد في الإجازات الرسمية.
          </p>
          <h2>تكلفة الشحن</h2>
          <p>
            تكلفة الشحن بتتحسب حسب المحافظة (من 50 جنيه للشرقية لحد 100
            جنيه للمحافظات البعيدة) وبتظهرلك بوضوح في صفحة إتمام الطلب
            قبل ما تأكد، من غير أي مصاريف مخفية.
          </p>
          <h2>الدفع عند الاستلام</h2>
          <p>
            الدفع عند الاستلام متاح. ممكن نطلب عربون بسيط لتأكيد الطلب،
            وبيتخصم من الإجمالي وانت بتستلم.
          </p>
          <h2>تأكيد الطلب</h2>
          <p>
            بعد ما تعمل الطلب هنكلّمك أو نبعتلك واتساب للتأكيد قبل الشحن،
            فاتأكد إن رقم تليفونك مكتوب صح.
          </p>
        </>
      ) : (
        <>
          <h2>Delivery Time</h2>
          <p>
            We deliver across Egypt within {storeInfo.shippingDaysEn}. The
            period starts after order confirmation and may extend during
            public holidays.
          </p>
          <h2>Shipping Cost</h2>
          <p>
            Shipping cost depends on your governorate (50 EGP for Sharqia up
            to 100 EGP for far governorates) and is shown clearly at checkout
            before you confirm — no hidden fees.
          </p>
          <h2>Cash on Delivery</h2>
          <p>
            Cash on delivery is available. A small deposit may be requested
            to confirm your order; it is deducted from the total on delivery.
          </p>
          <h2>Order Confirmation</h2>
          <p>
            After placing your order we will call or message you on WhatsApp
            to confirm before shipping, so please double-check your phone
            number.
          </p>
        </>
      )}
    </InfoShell>
  );
}

export function Returns() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const site = useSite();

  return (
    <InfoShell
      subtitleAr="راحتك تهمنا"
      subtitleEn="YOUR COMFORT MATTERS"
      titleAr="سياسة الاسترجاع والاستبدال"
      titleEn="Returns & Exchange Policy"
    >
      {isArabic && site?.returnsTextAr ? <CustomText text={site.returnsTextAr} /> : isArabic ? (
        <>
          <h2>المدة</h2>
          <p>
            تقدر تسترجع أو تستبدل المنتج خلال {storeInfo.returnsDays} يوم من
            تاريخ الاستلام.
          </p>
          <h2>حالة المنتج</h2>
          <p>
            المنتج لازم يكون بحالته الأصلية ومن غير استخدام، ومعاه العلبة
            وكل الملحقات اللي جت معاه.
          </p>
          <h2>لو المنتج وصلك فيه عيب</h2>
          <p>
            لو وصلك منتج تالف أو مختلف عن اللي طلبته، كلّمنا في أقرب وقت
            وهنستبدله أو نرجّعلك فلوسك من غير ما تتحمل مصاريف شحن.
          </p>
          <h2>إزاي تبدأ الاسترجاع؟</h2>
          <p>
            كلّمنا من صفحة <Link to="/contact">تواصل معنا</Link> برقم الطلب،
            وهنرتب معاك الاستلام والاستبدال أو رد المبلغ.
          </p>
        </>
      ) : (
        <>
          <h2>Time Window</h2>
          <p>
            You can return or exchange your item within{" "}
            {storeInfo.returnsDays} days of delivery.
          </p>
          <h2>Item Condition</h2>
          <p>
            Items must be unused, in their original condition, with the box
            and all included accessories.
          </p>
          <h2>Damaged or Wrong Item</h2>
          <p>
            If your item arrives damaged or different from what you ordered,
            contact us right away and we will replace it or refund you at no
            shipping cost.
          </p>
          <h2>How to Start a Return</h2>
          <p>
            Message us via the <Link to="/contact">Contact</Link> page with
            your order number and we will arrange pickup and your exchange or
            refund.
          </p>
        </>
      )}
    </InfoShell>
  );
}

export function Faq() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const site = useSite();

  const faqs = isArabic
    ? [
        {
          q: "إزاي أعمل طلب؟",
          a: "اختار المنتج، ضيفه للسلة، وبعدين كمّل بياناتك في صفحة إتمام الطلب. هنكلّمك للتأكيد قبل الشحن.",
        },
        {
          q: "الدفع إزاي؟",
          a: "الدفع عند الاستلام، وممكن نطلب عربون بسيط لتأكيد الطلب بيتخصم من الإجمالي.",
        },
        {
          q: "الشحن بياخد قد إيه؟",
          a: `التوصيل ${storeInfo.shippingDaysAr}.`,
        },
        {
          q: "أقدر أتابع طلبي؟",
          a: "أيوه، من صفحة تتبع الطلب برقم الطلب ورقم التليفون اللي عملت بيه الطلب.",
        },
        {
          q: "أقدر أسترجع أو أستبدل؟",
          a: `أيوه، خلال ${storeInfo.returnsDays} يوم من الاستلام والمنتج بحالته الأصلية.`,
        },
      ]
    : [
        {
          q: "How do I place an order?",
          a: "Pick your product, add it to the cart, and complete your details at checkout. We will contact you to confirm before shipping.",
        },
        {
          q: "How do I pay?",
          a: "Cash on delivery. A small deposit may be requested to confirm your order and is deducted from the total.",
        },
        {
          q: "How long does shipping take?",
          a: `Delivery takes ${storeInfo.shippingDaysEn}.`,
        },
        {
          q: "Can I track my order?",
          a: "Yes, from the Track Order page using your order number and the phone number you ordered with.",
        },
        {
          q: "Can I return or exchange?",
          a: `Yes, within ${storeInfo.returnsDays} days of delivery, with the item in its original condition.`,
        },
      ];

  return (
    <InfoShell
      subtitleAr="أسئلة بتتكرر"
      subtitleEn="COMMON QUESTIONS"
      titleAr="الأسئلة الشائعة"
      titleEn="FAQs"
    >
      {isArabic && site?.faqTextAr ? <CustomText text={site.faqTextAr} /> : null}
      {(!isArabic || !site?.faqTextAr) && faqs.map((item) => (
        <div className="info-faq" key={item.q}>
          <h3>{item.q}</h3>
          <p>{item.a}</p>
        </div>
      ))}
    </InfoShell>
  );
}

const statusLabels = {
  pending: { ar: "قيد المراجعة", en: "Pending review" },
  confirmed: { ar: "تم تأكيد الطلب", en: "Confirmed" },
  shipped: { ar: "تم الشحن", en: "Shipped" },
  delivered: { ar: "تم التوصيل", en: "Delivered" },
  cancelled: { ar: "تم إلغاء الطلب", en: "Cancelled" },
};

export function TrackOrder() {
  const { language } = useLanguage();
  const isArabic = language === "AR";

  const [orderId, setOrderId] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setResult(null);
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/orders/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: orderId.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            (isArabic
              ? "مش لاقيين طلب بالبيانات دي."
              : "No order found with these details.")
        );
      }

      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleString(isArabic ? "ar-EG" : "en-EG");
  };

  const status = result
    ? statusLabels[result.status] || {
        ar: result.status,
        en: result.status,
      }
    : null;

  return (
    <InfoShell
      subtitleAr="طلبك فين دلوقتي؟"
      subtitleEn="WHERE IS MY ORDER?"
      titleAr="تتبع الطلب"
      titleEn="Track Your Order"
    >
      <p>
        {isArabic
          ? "اكتب رقم الطلب اللي وصلك بعد الشراء، ورقم التليفون اللي عملت بيه الطلب."
          : "Enter the order number you received and the phone number you ordered with."}
      </p>

      <form className="info-form" onSubmit={handleSubmit}>
        <label>
          {isArabic ? "رقم الطلب" : "Order Number"}
          <input
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            required
            dir="ltr"
          />
        </label>

        <label>
          {isArabic ? "رقم التليفون" : "Phone Number"}
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            inputMode="tel"
            placeholder="01xxxxxxxxx"
            dir="ltr"
          />
        </label>

        <button type="submit" disabled={loading}>
          {loading
            ? isArabic
              ? "جاري البحث..."
              : "Searching..."
            : isArabic
              ? "تتبع الطلب"
              : "Track Order"}
        </button>
      </form>

      {error && <p className="info-error">{error}</p>}

      {result && (
        <div className="info-card info-result">
          <h3>
            {isArabic ? "حالة الطلب: " : "Order Status: "}
            {isArabic ? status.ar : status.en}
          </h3>
          <p>
            {isArabic ? "تاريخ الطلب: " : "Ordered: "}
            {formatDate(result.createdAt)}
          </p>
          {result.updatedAt && (
            <p>
              {isArabic ? "آخر تحديث: " : "Last update: "}
              {formatDate(result.updatedAt)}
            </p>
          )}
          {result.deliveryDays && (
            <p>
              {isArabic
                ? `مدة الشحن المتوقعة: ${result.deliveryDays} يوم`
                : `Expected delivery: ${result.deliveryDays} days`}
            </p>
          )}
        </div>
      )}
    </InfoShell>
  );
}
