import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { auth } from "../../firebase/firebase";
import { useAuth } from "../../context/auth-context";
import { syncProfile } from "../../utils/accountSync";
import { governorates } from "../../data/governorates";
import { useLanguage } from "../../context/LanguageContext";
import "./Auth.css";

function authErrorMessage(error, isArabic) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": isArabic
      ? "الإيميل ده مسجل قبل كده، سجل دخول بدل ما تعمل حساب جديد."
      : "This email is already registered. Log in instead.",
    "auth/invalid-email": isArabic ? "الإيميل مش سليم." : "Invalid email.",
    "auth/weak-password": isArabic
      ? "الباسورد ضعيف، خليه 6 حروف أو أرقام على الأقل."
      : "Weak password, use at least 6 characters.",
    "auth/invalid-credential": isArabic
      ? "الإيميل أو الباسورد غلط."
      : "Wrong email or password.",
    "auth/user-not-found": isArabic
      ? "الإيميل أو الباسورد غلط."
      : "Wrong email or password.",
    "auth/wrong-password": isArabic
      ? "الإيميل أو الباسورد غلط."
      : "Wrong email or password.",
    "auth/user-disabled": isArabic
      ? "الحساب ده موقوف، تواصل مع المتجر."
      : "This account is disabled. Contact the store.",
    "auth/too-many-requests": isArabic
      ? "محاولات كتير، استنى شوية وجرّب تاني."
      : "Too many attempts, wait a bit and try again.",
  };
  return messages[code] || error?.message || (isArabic ? "حصلت مشكلة، جرّب تاني." : "Something went wrong.");
}

export function Register() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    governorate: "",
    address: "",
    password: "",
    confirmPassword: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^01\d{9}$/.test(form.phone.trim())) {
      setError(isArabic ? "رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 01." : "Phone must be 11 digits starting with 01.");
      return;
    }
    if (form.password.length < 6) {
      setError(isArabic ? "الباسورد لازم 6 حروف أو أرقام على الأقل." : "Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(isArabic ? "الباسوردين مش زي بعض." : "Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        form.email.trim(),
        form.password
      );
      await updateProfile(credential.user, { displayName: form.name.trim() });
      await syncProfile(credential.user, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        governorate: form.governorate,
        address: form.address.trim(),
      });
      await refreshProfile();
      navigate("/profile");
    } catch (err) {
      setError(authErrorMessage(err, isArabic));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>{isArabic ? "اعمل حسابك" : "Create your account"}</h1>
        <p>{isArabic ? "حساب واحد لكل عميل، وطلباتك هتلاقيها دايمًا في بروفايلك." : "One account per customer, your orders always in your profile."}</p>
        {error && <div className="auth-error">{error}</div>}
        <label>{isArabic ? "الاسم بالكامل" : "Full name"}
          <input value={form.name} onChange={set("name")} required />
        </label>
        <label>{isArabic ? "الإيميل" : "Email"}
          <input type="email" dir="ltr" value={form.email} onChange={set("email")} required />
        </label>
        <label>{isArabic ? "رقم الموبايل" : "Phone"}
          <input dir="ltr" inputMode="tel" placeholder="01xxxxxxxxx" value={form.phone} onChange={set("phone")} required />
        </label>
        <label>{isArabic ? "المحافظة" : "Governorate"}
          <select value={form.governorate} onChange={set("governorate")} required>
            <option value="">{isArabic ? "اختار المحافظة" : "Choose governorate"}</option>
            {governorates.map((g) => (
              <option key={g.value} value={g.value}>{isArabic ? g.labelAr : g.value}</option>
            ))}
          </select>
        </label>
        <label>{isArabic ? "العنوان" : "Address"}
          <input value={form.address} onChange={set("address")} required />
        </label>
        <label>{isArabic ? "الباسورد" : "Password"}
          <input type="password" dir="ltr" value={form.password} onChange={set("password")} required />
        </label>
        <label>{isArabic ? "أكد الباسورد" : "Confirm password"}
          <input type="password" dir="ltr" value={form.confirmPassword} onChange={set("confirmPassword")} required />
        </label>
        <button className="auth-submit" disabled={busy}>
          {busy ? (isArabic ? "جاري إنشاء الحساب..." : "Creating...") : isArabic ? "إنشاء الحساب" : "Create account"}
        </button>
        <p className="auth-switch">
          {isArabic ? "عندك حساب أصلًا؟" : "Already have an account?"}{" "}
          <Link to="/login">{isArabic ? "سجل دخول" : "Log in"}</Link>
        </p>
      </form>
    </main>
  );
}

export function Login() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncProfile(credential.user, {});
      await refreshProfile();
      navigate("/profile");
    } catch (err) {
      setError(authErrorMessage(err, isArabic));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError(isArabic ? "اكتب إيميلك الأول وبعدين دوس نسيت الباسورد." : "Enter your email first.");
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice(isArabic ? "بعتنا لينك تغيير الباسورد على إيميلك." : "Password reset link sent to your email.");
    } catch (err) {
      setError(authErrorMessage(err, isArabic));
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>{isArabic ? "سجل دخول" : "Log in"}</h1>
        <p>{isArabic ? "أهلًا بيك تاني في NOVELLE." : "Welcome back to NOVELLE."}</p>
        {error && <div className="auth-error">{error}</div>}
        {notice && <div className="auth-notice">{notice}</div>}
        <label>{isArabic ? "الإيميل" : "Email"}
          <input type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>{isArabic ? "الباسورد" : "Password"}
          <input type="password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button className="auth-submit" disabled={busy}>
          {busy ? (isArabic ? "جاري الدخول..." : "Logging in...") : isArabic ? "دخول" : "Log in"}
        </button>
        <button type="button" className="auth-link-btn" onClick={handleReset}>
          {isArabic ? "نسيت الباسورد؟" : "Forgot password?"}
        </button>
        <p className="auth-switch">
          {isArabic ? "لسه معندكش حساب؟" : "No account yet?"}{" "}
          <Link to="/register">{isArabic ? "اعمل حساب" : "Create one"}</Link>
        </p>
      </form>
    </main>
  );
}
