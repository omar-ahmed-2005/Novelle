import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ImagePlus, ShoppingBag, Minus, Plus } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useCart } from "../../context/CartContext";
import { compressImageFile } from "../../utils/compressImage";
import "./CustomFrame.css";

// برواز بصورة العميل: نفس مقاسات وأسعار براويز المتجر، خصم 40%.
const SIZES = [
  { label: "20*15", price: 200 },
  { label: "30*20", price: 300 },
  { label: "40*30", price: 400 },
];
const DISCOUNT = 40;

export default function CustomFrame() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [photo, setPhoto] = useState("");
  const [size, setSize] = useState(SIZES[1]);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const finalPrice = Math.round(size.price * (1 - DISCOUNT / 100));

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(
        isArabic
          ? "الملف ده مش صورة. ارفع صورة JPG أو PNG عشان نشوفها في البرواز."
          : "That file is not an image. Upload a JPG or PNG photo."
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      // ضغط بجودة أعلى شوية عشان الطباعة
      const dataUrl = await compressImageFile(file, { maxSide: 1200, maxLength: 800000 });
      setPhoto(dataUrl);
    } catch {
      setError(isArabic ? "معرفناش نجهّز الصورة، جرّب صورة تانية." : "Could not prepare the photo, try another.");
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = () => {
    if (!photo) {
      setError(isArabic ? "ارفع صورتك الأول عشان نعملك البرواز." : "Upload your photo first.");
      return;
    }
    const id = `CUSTOM-${Date.now().toString(36).toUpperCase()}`;
    addToCart(
      {
        id,
        productCode: id,
        type: "custom-frame",
        name: "Custom Frame (Your Photo)",
        nameAr: "برواز بصورتك",
        image: photo,
        customImage: photo,
        sizeLabel: size.label,
        price: finalPrice,
        oldPrice: size.price,
        discount: DISCOUNT,
        stock: 20,
      },
      quantity
    );
    navigate("/cart");
  };

  return (
    <main className="custom-frame-page">
      <h1>{isArabic ? "برواز بصورتك 🖼️" : "Frame with your photo"}</h1>
      <p className="custom-frame-intro">
        {isArabic
          ? "ارفع صورتك أو صورة حد بتحبه، وهنحطها لك في برواز شيك بنفس جودة براويز المتجر. اختار المقاس وضيفه للسلة."
          : "Upload your photo and we will frame it for you. Pick a size and add it to the cart."}
      </p>

      {error && <div className="custom-frame-error">{error}</div>}

      <div className="custom-frame-layout">
        <div className="custom-frame-preview">
          <div className="frame-mockup">
            {photo ? (
              <img src={photo} alt={isArabic ? "صورتك في البرواز" : "Your photo in the frame"} />
            ) : (
              <div className="frame-placeholder">
                <ImagePlus size={44} />
                <span>{isArabic ? "صورتك هتظهر هنا" : "Your photo will appear here"}</span>
              </div>
            )}
          </div>
          <label className="custom-frame-upload">
            <ImagePlus size={18} />
            {busy
              ? isArabic ? "جاري تجهيز الصورة..." : "Preparing..."
              : photo
                ? isArabic ? "غيّر الصورة" : "Change photo"
                : isArabic ? "ارفع صورتك" : "Upload your photo"}
            <input type="file" accept="image/*" hidden onChange={handleFile} />
          </label>
        </div>

        <div className="custom-frame-options">
          <h2>{isArabic ? "اختار المقاس" : "Choose size"}</h2>
          <div className="custom-frame-sizes">
            {SIZES.map((option) => (
              <button
                key={option.label}
                type="button"
                className={size.label === option.label ? "size-btn active" : "size-btn"}
                onClick={() => setSize(option)}
              >
                <span dir="ltr">{option.label}</span>
                <small>
                  <s>{option.price}</s> {Math.round(option.price * (1 - DISCOUNT / 100))}{" "}
                  {isArabic ? "ج.م" : "EGP"}
                </small>
              </button>
            ))}
          </div>

          <h2>{isArabic ? "الكمية" : "Quantity"}</h2>
          <div className="custom-frame-qty">
            <button type="button" aria-label="-" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
              <Minus size={16} />
            </button>
            <strong>{quantity}</strong>
            <button type="button" aria-label="+" onClick={() => setQuantity((q) => Math.min(20, q + 1))}>
              <Plus size={16} />
            </button>
          </div>

          <div className="custom-frame-total">
            {isArabic ? "الإجمالي" : "Total"}:{" "}
            <strong>
              {finalPrice * quantity} {isArabic ? "ج.م" : "EGP"}
            </strong>{" "}
            <s>
              {size.price * quantity} {isArabic ? "ج.م" : "EGP"}
            </s>{" "}
            <span className="custom-frame-badge">-{DISCOUNT}%</span>
          </div>

          <button type="button" className="custom-frame-add" disabled={busy} onClick={handleAdd}>
            <ShoppingBag size={18} />
            {isArabic ? "ضيف البرواز للسلة" : "Add frame to cart"}
          </button>

          <p className="custom-frame-note">
            {isArabic ? (
              <>
                عاوز برواز جاهز؟ شوف <Link to="/shop/frames">براويز المتجر</Link>
              </>
            ) : (
              <>
                Prefer a ready frame? See <Link to="/shop/frames">our frames</Link>
              </>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
