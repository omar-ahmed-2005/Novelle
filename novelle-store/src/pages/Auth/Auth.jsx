import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  updateProfile,
} from "firebase/auth";
import { auth } from "../../firebase/firebase";
import { useAuth } from "../../context/auth-context";
import { syncProfile } from "../../utils/accountSync";
import { governorates } from "../../data/governorates";
import { useLanguage } from "../../context/LanguageContext";
import { API_BASE } from "../../config/api";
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
    "auth/popup-closed-by-user": isArabic
      ? "قفلت نافذة جوجل قبل ما تكمل، جرّب تاني."
      : "Google window was closed before finishing.",
    "auth/popup-blocked": isArabic
      ? "المتصفح منع نافذة جوجل، اسمح بالنوافذ المنبثقة وجرّب تاني."
      : "Popup blocked, allow popups and try again.",
    "auth/account-exists-with-different-credential": isArabic
      ? "الإيميل ده مسجل بطريقة تانية، سجل دخول بالإيميل والباسورد."
      : "This email uses a different sign-in method.",
    "auth/operation-not-allowed": isArabic
      ? "الدخول بجوجل لسه مش متفعل من إدارة المتجر."
      : "Google sign-in is not enabled yet.",
    // دومين الموقع مش مضاف في Firebase Authorized domains:
    // العميل يشوف رسالة ودودة، والإدارة تعرف تصلحها من Firebase Console.
    "auth/unauthorized-domain": isArabic
      ? "الدخول بجوجل مش متاح دلوقتي، سجل دخول بالإيميل والباسورد أو كلمنا واتساب وهنساعدك. (للإدارة: ضيف دومين الموقع في Firebase ← Authentication ← Settings ← Authorized domains)"
      : "Google sign-in is unavailable right now. Use email and password, or contact us on WhatsApp.",
  };
  return messages[code] || error?.message || (isArabic ? "حصلت مشكلة، جرّب تاني." : "Something went wrong.");
}

// ===== أكواد التحقق + الدخول بجوجل =====
async function authApi(path, body, firebaseUser) {
  const headers = { "Content-Type": "application/json" };
  if (firebaseUser) headers.Authorization = `Bearer ${await firebaseUser.getIdToken(true)}`;
  const response = await fetch(`${API_BASE}/api/auth/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body || {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) {
    const err = new Error(data.message || "حصلت مشكلة، جرّب تاني.");
    err.retryAfterSeconds = data.retryAfterSeconds;
    throw err;
  }
  return data;
}

function useCooldown() {
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);
  return [cooldown, setCooldown];
}

function GoogleButton({ isArabic, busy, onDone, onError }) {
  const [googleBusy, setGoogleBusy] = useState(false);
  const handleGoogle = async () => {
    onError("");
    setGoogleBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      const credential = await signInWithPopup(auth, provider);
      // مزامنة البروفايل بالاسم والصورة من جوجل
      await syncProfile(credential.user, {
        name: credential.user.displayName || "",
        photo: credential.user.photoURL || "",
      }).catch(() => syncProfile(credential.user, {}));
      await onDone();
    } catch (err) {
      onError(authErrorMessage(err, isArabic));
    } finally {
      setGoogleBusy(false);
    }
  };
  return (
    <button type="button" className="auth-google" disabled={busy || googleBusy} onClick={handleGoogle}>
      <span className="auth-google-g">G</span>
      {googleBusy
        ? isArabic ? "جاري الدخول بجوجل..." : "Signing in with Google..."
        : isArabic ? "الدخول بجوجل" : "Continue with Google"}
    </button>
  );
}

// خطوة إدخال كود تأكيد الإيميل بعد التسجيل
export function VerifyEmailStep({ isArabic, onVerified }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useCooldown();

  const sendCode = async () => {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const data = await authApi("send-verification-code", {}, auth.currentUser);
      setNotice(data.message);
      setCooldown(60);
      if (data.alreadyVerified) onVerified();
    } catch (err) {
      setError(err.message);
      if (err.retryAfterSeconds) setCooldown(err.retryAfterSeconds);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const verify = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await authApi("verify-email-code", { code: code.trim() }, auth.currentUser);
      await auth.currentUser?.reload();
      onVerified();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="auth-card" onSubmit={verify}>
      <h1>{isArabic ? "أكد إيميلك" : "Verify your email"}</h1>
      <p>
        {isArabic
          ? `بعتنا كود من 6 أرقام على ${auth.currentUser?.email || "إيميلك"}. اكتبه هنا عشان تفعّل حسابك.`
          : "We sent a 6-digit code to your email. Enter it to activate your account."}
      </p>
      {error && <div className="auth-error">{error}</div>}
      {notice && <div className="auth-notice">{notice}</div>}
      <label>
        {isArabic ? "كود التحقق" : "Verification code"}
        <input
          dir="ltr"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="------"
          style={{ textAlign: "center", fontSize: 24, letterSpacing: 8 }}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          required
        />
      </label>
      <button className="auth-submit" disabled={busy || code.length !== 6}>
        {busy
          ? isArabic ? "جاري التأكيد..." : "Verifying..."
          : isArabic ? "تأكيد الحساب" : "Verify account"}
      </button>
      <button type="button" className="auth-link-btn" disabled={busy || cooldown > 0} onClick={sendCode}>
        {cooldown > 0
          ? isArabic ? `ابعت الكود تاني بعد ${cooldown} ثانية` : `Resend in ${cooldown}s`
          : isArabic ? "الكود موصلش؟ ابعته تاني" : "Resend code"}
      </button>
    </form>
  );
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
  const [needsVerify, setNeedsVerify] = useState(false);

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
      // الحساب اتعمل، بس لازم تأكيد الإيميل بالكود الأول
      setNeedsVerify(true);
    } catch (err) {
      setError(authErrorMessage(err, isArabic));
    } finally {
      setBusy(false);
    }
  };

  if (needsVerify) {
    return (
      <main className="auth-page">
        <VerifyEmailStep isArabic={isArabic} onVerified={() => navigate("/profile")} />
      </main>
    );
  }

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>{isArabic ? "اعمل حسابك" : "Create your account"}</h1>
        <p>{isArabic ? "حساب واحد لكل عميل، وطلباتك هتلاقيها دايمًا في بروفايلك. هنبعتلك كود تأكيد على إيميلك." : "One account per customer. We will email you a verification code."}</p>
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
        <div className="auth-divider">{isArabic ? "أو" : "or"}</div>
        <GoogleButton
          isArabic={isArabic}
          busy={busy}
          onError={setError}
          onDone={async () => { await refreshProfile(); navigate("/profile"); }}
        />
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
  const [needsVerify, setNeedsVerify] = useState(false);
  const [forgotStep, setForgotStep] = useState(0);
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [cooldown, setCooldown] = useCooldown();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      await syncProfile(credential.user, {});
      await refreshProfile();
      if (!credential.user.emailVerified) {
        setNeedsVerify(true);
        return;
      }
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
    setBusy(true);
    try {
      const data = await authApi("forgot-password", { email: email.trim() });
      setNotice(data.message);
      setForgotStep(1);
      setCooldown(60);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (newPassword.length < 6) {
      setError(isArabic ? "الباسورد الجديد لازم 6 حروف أو أرقام على الأقل." : "Password must be at least 6 characters.");
      return;
    }
    setBusy(true);
    try {
      const data = await authApi("reset-password", {
        email: email.trim(),
        code: resetCode.trim(),
        newPassword,
      });
      setNotice(data.message);
      setForgotStep(0);
      setResetCode("");
      setNewPassword("");
      setPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (needsVerify) {
    return (
      <main className="auth-page">
        <VerifyEmailStep isArabic={isArabic} onVerified={() => navigate("/profile")} />
      </main>
    );
  }

  if (forgotStep === 1) {
    return (
      <main className="auth-page">
        <form className="auth-card" onSubmit={handleResetSubmit}>
          <h1>{isArabic ? "غيّر الباسورد" : "Reset password"}</h1>
          <p>
            {isArabic
              ? `لو الإيميل ${email} مسجل، هيوصله كود من 6 أرقام. اكتبه مع الباسورد الجديد.`
              : "Enter the 6-digit code sent to your email and your new password."}
          </p>
          {error && <div className="auth-error">{error}</div>}
          {notice && <div className="auth-notice">{notice}</div>}
          <label>
            {isArabic ? "كود التحقق" : "Verification code"}
            <input
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="------"
              style={{ textAlign: "center", fontSize: 24, letterSpacing: 8 }}
              value={resetCode}
              onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ""))}
              required
            />
          </label>
          <label>
            {isArabic ? "الباسورد الجديد" : "New password"}
            <input
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </label>
          <button className="auth-submit" disabled={busy || resetCode.length !== 6}>
            {busy
              ? isArabic ? "جاري التغيير..." : "Resetting..."
              : isArabic ? "تغيير الباسورد" : "Reset password"}
          </button>
          <button type="button" className="auth-link-btn" disabled={busy || cooldown > 0} onClick={handleReset}>
            {cooldown > 0
              ? isArabic ? `ابعت الكود تاني بعد ${cooldown} ثانية` : `Resend in ${cooldown}s`
              : isArabic ? "الكود موصلش؟ ابعته تاني" : "Resend code"}
          </button>
          <button type="button" className="auth-link-btn" onClick={() => setForgotStep(0)}>
            {isArabic ? "رجوع لتسجيل الدخول" : "Back to login"}
          </button>
        </form>
      </main>
    );
  }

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
        <div className="auth-divider">{isArabic ? "أو" : "or"}</div>
        <GoogleButton
          isArabic={isArabic}
          busy={busy}
          onError={setError}
          onDone={async () => { await refreshProfile(); navigate("/profile"); }}
        />
        <p className="auth-switch">
          {isArabic ? "لسه معندكش حساب؟" : "No account yet?"}{" "}
          <Link to="/register">{isArabic ? "اعمل حساب" : "Create one"}</Link>
        </p>
      </form>
    </main>
  );
}
