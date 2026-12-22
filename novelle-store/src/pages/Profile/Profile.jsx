import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import { useAuth } from "../../context/auth-context";
import { syncProfile } from "../../utils/accountSync";
import { API_BASE } from "../../config/api";
import { governorates, governorateLabel } from "../../data/governorates";
import { useLanguage } from "../../context/LanguageContext";
import "./Profile.css";

const statusSteps = ["pending", "confirmed", "shipped", "delivered"];
const statusLabels = {
  pending: { ar: "قيد التأكيد", en: "Pending" },
  confirmed: { ar: "اتأكد", en: "Confirmed" },
  shipped: { ar: "في الطريق", en: "Shipped" },
  delivered: { ar: "اتسلم", en: "Delivered" },
  cancelled: { ar: "اتلغى", en: "Cancelled" },
};

function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const max = 400;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const { language } = useLanguage();
  const isArabic = language === "AR";
  const { user, profile, loading, logout, refreshProfile, setProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "info";

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [form, setForm] = useState({ phone: "", governorate: "", address: "", photo: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [deletePassword, setDeletePassword] = useState("");

  const [formUid, setFormUid] = useState(null);
  if (profile && formUid !== profile.uid) {
    setFormUid(profile.uid);
    setForm({
      phone: profile.phone || "",
      governorate: profile.governorate || "",
      address: profile.address || "",
      photo: profile.photo || "",
    });
  }

  useEffect(() => {
    if (!user || tab !== "orders") return;
    const load = async () => {
      setOrdersLoading(true);
      try {
        const token = await user.getIdToken();
        const response = await fetch(`${API_BASE}/api/account/orders`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        setOrders(data.orders || []);
      } catch {
        setOrders([]);
      } finally {
        setOrdersLoading(false);
      }
    };
    load();
  }, [user, tab]);

  if (loading) {
    return <main className="profile-page"><p>{isArabic ? "جاري التحميل..." : "Loading..."}</p></main>;
  }
  if (!user) {
    return (
      <main className="profile-page">
        <div className="profile-card">
          <h1>{isArabic ? "سجل دخول الأول" : "Log in first"}</h1>
          <p>{isArabic ? "عشان تشوف بروفايلك وطلباتك لازم يكون عندك حساب." : "You need an account to see your profile and orders."}</p>
          <div className="profile-actions">
            <Link className="profile-btn" to="/login">{isArabic ? "سجل دخول" : "Log in"}</Link>
            <Link className="profile-btn secondary" to="/register">{isArabic ? "اعمل حساب" : "Create account"}</Link>
          </div>
        </div>
      </main>
    );
  }

  const ensureProfile = async () => {
    if (profile) return profile;
    const created = await syncProfile(user, { name: user.displayName || "" });
    setProfile(created);
    return created;
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      await ensureProfile();
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/account/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setProfile(data.profile);
      setMessage(isArabic ? "بياناتك اتحفظت ✅" : "Saved ✅");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const photo = await compressPhoto(file);
      setForm((f) => ({ ...f, photo }));
    } catch {
      setError(isArabic ? "الصورة دي مش نافعة، جرّب صورة تانية." : "Invalid image.");
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");
    if (passwords.next.length < 6) {
      setError(isArabic ? "الباسورد الجديد لازم 6 حروف أو أرقام على الأقل." : "New password too short.");
      return;
    }
    setBusy(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, passwords.current);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, passwords.next);
      setPasswords({ current: "", next: "" });
      setMessage(isArabic ? "الباسورد اتغير ✅" : "Password changed ✅");
    } catch {
      setError(isArabic ? "الباسورد الحالي غلط." : "Current password is wrong.");
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    if (!window.confirm(isArabic ? "متأكد إنك عاوز تحذف حسابك نهائيًا؟ مش هتعرف ترجعه." : "Delete your account permanently?")) return;
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const credential = EmailAuthProvider.credential(user.email, deletePassword);
      await reauthenticateWithCredential(user, credential);
      const token = await user.getIdToken();
      const response = await fetch(`${API_BASE}/api/account/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      await logout().catch(() => {});
      navigate("/");
    } catch (err) {
      setError(
        err.code?.startsWith("auth/")
          ? isArabic ? "اكتب باسوردك الحالي صح عشان نأكد الحذف." : "Enter your current password."
          : err.message
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const tabs = [
    { id: "info", label: isArabic ? "بياناتي" : "My info" },
    { id: "orders", label: isArabic ? "طلباتي" : "My orders" },
    { id: "settings", label: isArabic ? "الإعدادات" : "Settings" },
  ];

  return (
    <main className="profile-page">
      <div className="profile-head">
        {profile?.photo ? (
          <img className="profile-avatar" src={profile.photo} alt="" />
        ) : (
          <div className="profile-avatar placeholder">{(profile?.name || user.email || "?").charAt(0)}</div>
        )}
        <div>
          <h1>{profile?.name || user.displayName || (isArabic ? "حسابي" : "My account")}</h1>
          <p dir="ltr">{user.email}</p>
        </div>
      </div>

      <nav className="profile-tabs">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => setSearchParams({ tab: t.id })}
          >
            {t.label}
          </button>
        ))}
        <button onClick={handleLogout}>{isArabic ? "تسجيل خروج" : "Log out"}</button>
      </nav>

      {message && <div className="profile-notice">{message}</div>}
      {error && <div className="profile-error">{error}</div>}

      {tab === "info" && (
        <section className="profile-card">
          <h2>{isArabic ? "بياناتي" : "My info"}</h2>
          {!profile && (
            <p>
              {isArabic ? "بروفايلك لسه ما اتعملش، دوس هنا عشان نعمله:" : "Your profile is not set up yet:"}{" "}
              <button className="profile-link-btn" onClick={() => ensureProfile().then(() => refreshProfile())}>
                {isArabic ? "إنشاء البروفايل" : "Create profile"}
              </button>
            </p>
          )}
          <dl className="profile-info">
            <div><dt>{isArabic ? "الاسم" : "Name"}</dt><dd>{profile?.name || "-"}</dd></div>
            <div><dt>{isArabic ? "الإيميل" : "Email"}</dt><dd dir="ltr">{profile?.email || user.email}</dd></div>
            <div><dt>{isArabic ? "الموبايل" : "Phone"}</dt><dd dir="ltr">{profile?.phone || "-"}</dd></div>
            <div><dt>{isArabic ? "المحافظة" : "Governorate"}</dt><dd>{governorateLabel(profile?.governorate, isArabic) || "-"}</dd></div>
            <div><dt>{isArabic ? "العنوان" : "Address"}</dt><dd>{profile?.address || "-"}</dd></div>
          </dl>
        </section>
      )}

      {tab === "orders" && (
        <section className="profile-card">
          <h2>{isArabic ? "طلباتي وتتبعها" : "My orders"}</h2>
          {ordersLoading ? (
            <p>{isArabic ? "جاري تحميل طلباتك..." : "Loading..."}</p>
          ) : orders.length === 0 ? (
            <p>{isArabic ? "لسه ما عملتش طلبات من الحساب ده. أي طلب تعمله وانت مسجل دخول هيظهر هنا." : "No orders yet on this account."}</p>
          ) : (
            orders.map((order) => {
              const stepIndex = statusSteps.indexOf(order.status);
              return (
                <article className="profile-order" key={order.id}>
                  <header>
                    <strong dir="ltr">{order.id}</strong>
                    <span>{order.createdAt ? new Date(order.createdAt).toLocaleDateString(isArabic ? "ar-EG" : "en-GB") : ""}</span>
                    <span className={`order-status ${order.status}`}>
                      {statusLabels[order.status]?.[isArabic ? "ar" : "en"] || order.status}
                    </span>
                  </header>
                  {order.status !== "cancelled" && (
                    <div className="order-timeline">
                      {statusSteps.map((step, i) => (
                        <div key={step} className={`timeline-step ${i <= stepIndex ? "done" : ""}`}>
                          <span className="timeline-dot" />
                          <small>{statusLabels[step][isArabic ? "ar" : "en"]}</small>
                        </div>
                      ))}
                    </div>
                  )}
                  <ul>
                    {(order.items || []).map((item, i) => (
                      <li key={i}>
                        {(isArabic ? item.nameAr : item.name) || item.nameAr || item.name || item.productCode}
                        {item.sizeLabel ? ` — ${isArabic ? "مقاس" : "Size"} ${item.sizeLabel}` : ""}
                        {` × ${item.quantity}`}
                      </li>
                    ))}
                  </ul>
                  <footer>
                    {isArabic ? "الإجمالي" : "Total"}: {Number(order.total || 0).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}
                    {" · "}
                    {isArabic ? "العربون" : "Deposit"}: {Number(order.depositAmount || 0)} {isArabic ? "ج.م" : "EGP"}
                    {order.depositStatus === "paid" ? (isArabic ? " (اتدفع)" : " (paid)") : (isArabic ? " (لسه ما اتأكدش)" : " (pending)")}
                  </footer>
                </article>
              );
            })
          )}
        </section>
      )}

      {tab === "settings" && (
        <>
          <form className="profile-card" onSubmit={saveSettings}>
            <h2>{isArabic ? "إعدادات الحساب" : "Account settings"}</h2>
            <label className="profile-field">{isArabic ? "الاسم (مش بيتغير)" : "Name (cannot change)"}
              <input value={profile?.name || ""} disabled />
            </label>
            <label className="profile-field">{isArabic ? "صورة البروفايل" : "Profile photo"}
              {form.photo && <img className="profile-avatar small" src={form.photo} alt="" />}
              <input type="file" accept="image/*" onChange={handlePhoto} />
            </label>
            <label className="profile-field">{isArabic ? "رقم الموبايل" : "Phone"}
              <input dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label className="profile-field">{isArabic ? "المحافظة" : "Governorate"}
              <select value={form.governorate} onChange={(e) => setForm({ ...form, governorate: e.target.value })}>
                <option value="">{isArabic ? "اختار المحافظة" : "Choose"}</option>
                {governorates.map((g) => (
                  <option key={g.value} value={g.value}>{isArabic ? g.labelAr : g.value}</option>
                ))}
              </select>
            </label>
            <label className="profile-field">{isArabic ? "العنوان" : "Address"}
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <button className="profile-btn" disabled={busy}>{isArabic ? "حفظ" : "Save"}</button>
          </form>

          <form className="profile-card" onSubmit={changePassword}>
            <h2>{isArabic ? "تغيير الباسورد" : "Change password"}</h2>
            <label className="profile-field">{isArabic ? "الباسورد الحالي" : "Current password"}
              <input type="password" dir="ltr" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} required />
            </label>
            <label className="profile-field">{isArabic ? "الباسورد الجديد" : "New password"}
              <input type="password" dir="ltr" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} required />
            </label>
            <button className="profile-btn" disabled={busy}>{isArabic ? "تغيير الباسورد" : "Change password"}</button>
          </form>

          <section className="profile-card danger">
            <h2>{isArabic ? "حذف الحساب" : "Delete account"}</h2>
            <p>{isArabic ? "حذف الحساب نهائي ومش هتعرف ترجعه. اكتب باسوردك للتأكيد." : "Permanent. Enter your password to confirm."}</p>
            <label className="profile-field">{isArabic ? "الباسورد الحالي" : "Current password"}
              <input type="password" dir="ltr" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} />
            </label>
            <button className="profile-btn danger-btn" disabled={busy || !deletePassword} onClick={deleteAccount}>
              {isArabic ? "حذف حسابي نهائيًا" : "Delete my account"}
            </button>
          </section>
        </>
      )}
    </main>
  );
}
