import { useCallback, useEffect, useState } from "react";
import { API_BASE } from "../../config/api";
import { governorates, governorateLabel } from "../../data/governorates";
import { compressImageFile } from "../../utils/compressImage";

// سيكشنز الداشبورد الجديدة في v8: الحسابات المسجلة + المجموعات.
// ملحوظة: الباسوردات مش بتظهر هنا أبدًا، Firebase ماسكها مشفرة.

const box = {
  background: "#222",
  border: "1px solid #383838",
  borderRadius: 14,
  padding: 20,
  marginBottom: 20,
};
const input = {
  padding: "10px 12px",
  borderRadius: 9,
  border: "1px solid #414141",
  background: "#191919",
  color: "#f7f5f2",
  fontFamily: "inherit",
};
const btn = {
  padding: "9px 16px",
  borderRadius: 9,
  border: "none",
  background: "#8b2635",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
  fontFamily: "inherit",
};
const ghostBtn = { ...btn, background: "#333" };
const dangerBtn = { ...btn, background: "#b3261e" };

const fmtDate = (value) =>
  value ? new Date(value).toLocaleString("ar-EG") : "-";

export function AccountsSection({ getAdminToken }) {
  const [accounts, setAccounts] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [govFilter, setGovFilter] = useState("all");
  const [offer, setOffer] = useState({ subject: "", message: "" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;
      const response = await fetch(`${API_BASE}/api/admin/accounts`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setAccounts(data.accounts || []);
      setSubscribers(data.subscribers || []);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getAdminToken();
        if (!token || cancelled) return;
        const response = await fetch(`${API_BASE}/api/admin/accounts`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (cancelled) return;
        if (!response.ok || !data.success) throw new Error(data.message || "Error");
        setAccounts(data.accounts || []);
        setSubscribers(data.subscribers || []);
      } catch (err) {
        if (!cancelled) setMessage(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [getAdminToken]);

  const act = async (url, options, successMessage) => {
    try {
      const token = await getAdminToken();
      const response = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(options?.headers || {}),
        },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setMessage(data.message || successMessage);
      await load();
      return data;
    } catch (err) {
      setMessage(err.message);
      return null;
    }
  };

  const toggleBan = (account) =>
    act(
      `${API_BASE}/api/admin/accounts/${account.uid}/ban`,
      { method: "PATCH", body: JSON.stringify({ banned: !account.banned }) },
      "تم"
    );

  const deleteAccount = (account) => {
    if (!window.confirm(`متأكد إنك عاوز تحذف حساب ${account.email} نهائيًا؟`)) return;
    act(`${API_BASE}/api/admin/accounts/${account.uid}`, { method: "DELETE" }, "اتحذف");
  };

  const sendOffer = async (e) => {
    e.preventDefault();
    setSending(true);
    await act(
      `${API_BASE}/api/admin/send-offer`,
      { method: "POST", body: JSON.stringify(offer) },
      "اتبعت"
    );
    setSending(false);
  };

  const filtered = accounts.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (a.name || "").toLowerCase().includes(q) ||
      (a.email || "").toLowerCase().includes(q) ||
      (a.phone || "").includes(q);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "banned" ? a.banned : !a.banned);
    const matchesGov = govFilter === "all" || a.governorate === govFilter;
    return matchesSearch && matchesStatus && matchesGov;
  });

  return (
    <div dir="rtl">
      <div className="admin-heading">
        <h1>الحسابات المسجلة</h1>
        <p>
          كل عميل سجل حساب بيظهر هنا على طول: إيميله وموبايله ومحافظته
          وعنوانه وعدد طلباته. الباسوردات مش بتتخزن ولا بتظهر هنا —
          Firebase ماسكها مشفرة، وانت تقدر توقف أو تحذف أي حساب.
        </p>
      </div>

      {message && <div style={{ ...box, color: "#e6c98a" }}>{message}</div>}

      <div style={{ ...box, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input
          style={{ ...input, flex: 2, minWidth: 200 }}
          placeholder="ابحث بالاسم أو الإيميل أو الموبايل..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select style={input} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="active">شغال</option>
          <option value="banned">موقوف (بان)</option>
        </select>
        <select style={input} value={govFilter} onChange={(e) => setGovFilter(e.target.value)}>
          <option value="all">كل المحافظات</option>
          {governorates.map((g) => (
            <option key={g.value} value={g.value}>{g.labelAr}</option>
          ))}
        </select>
        <button style={ghostBtn} onClick={load}>تحديث</button>
      </div>

      <div style={box}>
        <h3>العملاء ({filtered.length} من {accounts.length})</h3>
        {loading ? (
          <p>جاري التحميل...</p>
        ) : filtered.length === 0 ? (
          <p>مفيش حسابات مطابقة.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ textAlign: "right", color: "#b9b0b0" }}>
                  <th style={{ padding: 8 }}>الاسم</th>
                  <th style={{ padding: 8 }}>الإيميل</th>
                  <th style={{ padding: 8 }}>الموبايل</th>
                  <th style={{ padding: 8 }}>المحافظة / العنوان</th>
                  <th style={{ padding: 8 }}>سجل</th>
                  <th style={{ padding: 8 }}>آخر دخول</th>
                  <th style={{ padding: 8 }}>طلبات</th>
                  <th style={{ padding: 8 }}>الحالة</th>
                  <th style={{ padding: 8 }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.uid} style={{ borderTop: "1px solid #383838" }}>
                    <td style={{ padding: 8 }}>
                      {a.photo && (
                        <img src={a.photo} alt="" style={{ width: 28, height: 28, borderRadius: "50%", verticalAlign: "middle", marginInlineEnd: 6 }} />
                      )}
                      {a.name || "-"}
                    </td>
                    <td style={{ padding: 8 }} dir="ltr">{a.email}</td>
                    <td style={{ padding: 8 }} dir="ltr">{a.phone || "-"}</td>
                    <td style={{ padding: 8 }}>
                      {governorateLabel(a.governorate) || "-"}
                      {a.address ? ` — ${a.address}` : ""}
                    </td>
                    <td style={{ padding: 8 }}>{fmtDate(a.createdAt)}</td>
                    <td style={{ padding: 8 }}>{fmtDate(a.lastLoginAt)}</td>
                    <td style={{ padding: 8 }}>{a.ordersCount}</td>
                    <td style={{ padding: 8, color: a.banned ? "#e45b5b" : "#4caf80", fontWeight: 700 }}>
                      {a.banned ? "موقوف" : "شغال"}
                    </td>
                    <td style={{ padding: 8, whiteSpace: "nowrap" }}>
                      <button style={ghostBtn} onClick={() => toggleBan(a)}>
                        {a.banned ? "شيل البان" : "بان"}
                      </button>{" "}
                      <button style={dangerBtn} onClick={() => deleteAccount(a)}>
                        حذف نهائي
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={box}>
        <h3>مشتركين النشرة «كن أول من يعرف» ({subscribers.length})</h3>
        {subscribers.length === 0 ? (
          <p>لسه محدش اشترك.</p>
        ) : (
          <ul style={{ lineHeight: 2 }}>
            {subscribers.map((s) => (
              <li key={s.email}>
                <span dir="ltr">{s.email}</span> — {fmtDate(s.createdAt)}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form style={box} onSubmit={sendOffer}>
        <h3>ابعت عرض بالإيميل لكل المسجلين</h3>
        <p style={{ color: "#b9b0b0", lineHeight: 1.8 }}>
          هيتبعت لكل الحسابات الشغالة + مشتركين النشرة. محتاج متغيرات
          SMTP على Render الأول (موجودة في ملف CHANGES-V8-AR.md).
        </p>
        <input
          style={{ ...input, width: "100%", marginBottom: 10 }}
          placeholder="عنوان العرض، مثال: خصم 30% على براويز اللاعبين"
          value={offer.subject}
          onChange={(e) => setOffer({ ...offer, subject: e.target.value })}
          required
        />
        <textarea
          style={{ ...input, width: "100%", minHeight: 120, marginBottom: 10 }}
          placeholder="نص العرض..."
          value={offer.message}
          onChange={(e) => setOffer({ ...offer, message: e.target.value })}
          required
        />
        <button style={btn} disabled={sending}>
          {sending ? "جاري الإرسال..." : "ابعت العرض للكل"}
        </button>
      </form>
    </div>
  );
}

const emptyCollection = {
  nameAr: "",
  name: "",
  descriptionAr: "",
  description: "",
  image: "",
  productCodes: "",
  bundlePrice: "",
  active: true,
};

export function CollectionsSection({ getAdminToken }) {
  const [collections, setCollections] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyCollection);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };
      const [colRes, prodRes] = await Promise.all([
        fetch(`${API_BASE}/api/collections/admin/all`, { headers }),
        fetch(`${API_BASE}/api/products/admin/all`, { headers }),
      ]);
      const colData = await colRes.json();
      const prodData = await prodRes.json();
      setCollections(colData.collections || []);
      setProducts(prodData.products || []);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const token = await getAdminToken();
        if (!token || cancelled) return;
        const headers = { Authorization: `Bearer ${token}` };
        const [colRes, prodRes] = await Promise.all([
          fetch(`${API_BASE}/api/collections/admin/all`, { headers }),
          fetch(`${API_BASE}/api/products/admin/all`, { headers }),
        ]);
        const colData = await colRes.json();
        const prodData = await prodRes.json();
        if (cancelled) return;
        setCollections(colData.collections || []);
        setProducts(prodData.products || []);
      } catch (err) {
        if (!cancelled) setMessage(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [getAdminToken]);

  const selectedCodes = form.productCodes
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((c) => c.toUpperCase());

  const toggleCode = (code) => {
    const next = selectedCodes.includes(code)
      ? selectedCodes.filter((c) => c !== code)
      : [...selectedCodes, code];
    setForm({ ...form, productCodes: next.join(", ") });
  };

  const handleImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setForm((f) => ({ ...f, image: dataUrl }));
    } catch {
      setMessage("معرفتش أجهّز الصورة، جرّب صورة تانية.");
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      const token = await getAdminToken();
      const url = editingId
        ? `${API_BASE}/api/collections/${editingId}`
        : `${API_BASE}/api/collections`;
      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...form, bundlePrice: Number(form.bundlePrice) }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setMessage(editingId ? "المجموعة اتعدلت ✅" : "المجموعة اتعملت ✅");
      setForm(emptyCollection);
      setEditingId(null);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const edit = (collection) => {
    setEditingId(collection.id);
    setForm({
      nameAr: collection.nameAr || "",
      name: collection.name || "",
      descriptionAr: collection.descriptionAr || "",
      description: collection.description || "",
      image: collection.image || "",
      productCodes: (collection.productCodes || []).join(", "),
      bundlePrice: collection.bundlePrice || "",
      active: collection.active === true,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (collection) => {
    if (!window.confirm(`متأكد إنك عاوز تحذف مجموعة «${collection.nameAr || collection.name}»؟`)) return;
    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_BASE}/api/collections/${collection.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setMessage("المجموعة اتحذفت.");
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  return (
    <div dir="rtl">
      <div className="admin-heading">
        <h1>المجموعات (Collections)</h1>
        <p>
          اعمل مجموعة من كذا منتج بسعر حنين لو العميل خدها كلها مع بعض.
          المجموعات دلوقتي للمنتجات من غير مقاسات بس.
        </p>
      </div>

      {message && <div style={{ ...box, color: "#e6c98a" }}>{message}</div>}

      <form style={box} onSubmit={submit}>
        <h3>{editingId ? "تعديل مجموعة" : "مجموعة جديدة"}</h3>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <input style={input} placeholder="اسم المجموعة بالعربي" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} required />
          <input style={input} placeholder="Collection name (English)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input style={input} placeholder="وصف بالعربي" value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })} />
          <input style={input} placeholder="Description (English)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input style={input} type="number" min="1" placeholder="سعر المجموعة كلها (جنيه)" value={form.bundlePrice} onChange={(e) => setForm({ ...form, bundlePrice: e.target.value })} required />
          <input style={input} placeholder="لينك صورة (أو ارفع من تحت)" value={form.image?.startsWith("data:") ? "" : form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
        </div>
        <div style={{ margin: "12px 0" }}>
          <input type="file" accept="image/*" onChange={handleImage} />
          {form.image && (
            <img src={form.image} alt="" style={{ width: 90, height: 90, objectFit: "cover", borderRadius: 10, display: "block", marginTop: 8 }} />
          )}
        </div>
        <p style={{ color: "#b9b0b0" }}>اختار منتجات المجموعة (منتجين على الأقل):</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {products.map((p) => {
            const hasSizes = Array.isArray(p.sizes) && p.sizes.length > 0;
            const selected = selectedCodes.includes(p.productCode);
            return (
              <button
                type="button"
                key={p.productCode}
                disabled={hasSizes}
                title={hasSizes ? "المنتج ده له مقاسات" : ""}
                onClick={() => toggleCode(p.productCode)}
                style={{
                  ...ghostBtn,
                  background: selected ? "#8b2635" : "#333",
                  opacity: hasSizes ? 0.4 : 1,
                }}
              >
                {p.productCode} — {p.nameAr || p.name}
                {hasSizes ? " (مقاسات)" : ""}
              </button>
            );
          })}
        </div>
        <input
          style={{ ...input, width: "100%", marginBottom: 12 }}
          placeholder="أو اكتب أكواد المنتجات مفصولة بفواصل: NVL-0009, NVL-0010"
          value={form.productCodes}
          onChange={(e) => setForm({ ...form, productCodes: e.target.value })}
          required
        />
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm({ ...form, active: e.target.checked })}
          />
          ظاهرة للعملاء
        </label>
        <button style={btn}>{editingId ? "حفظ التعديل" : "إنشاء المجموعة"}</button>
        {editingId && (
          <button
            type="button"
            style={{ ...ghostBtn, marginInlineStart: 8 }}
            onClick={() => { setEditingId(null); setForm(emptyCollection); }}
          >
            إلغاء
          </button>
        )}
      </form>

      <div style={box}>
        <h3>المجموعات الحالية ({collections.length})</h3>
        {loading ? (
          <p>جاري التحميل...</p>
        ) : collections.length === 0 ? (
          <p>لسه مفيش مجموعات.</p>
        ) : (
          collections.map((c) => (
            <div
              key={c.id}
              style={{
                display: "flex", justifyContent: "space-between", gap: 12,
                flexWrap: "wrap", borderTop: "1px solid #383838", padding: "14px 0",
              }}
            >
              <div>
                <strong>{c.nameAr || c.name}</strong>{" "}
                <span style={{ color: c.active ? "#4caf80" : "#e45b5b" }}>
                  {c.active ? "ظاهرة" : "مخفية"}
                </span>
                <div style={{ color: "#b9b0b0", lineHeight: 1.9 }}>
                  المنتجات: {(c.productCodes || []).join("، ")} · سعر المجموعة: {c.bundlePrice} ج.م
                  {c.originalTotal ? ` · لوحدهم: ${c.originalTotal} ج.م` : ""}
                  {c.savings ? ` · العميل يوفر ${c.savings} ج.م` : ""}
                </div>
              </div>
              <div>
                <button style={ghostBtn} onClick={() => edit(c)}>تعديل</button>{" "}
                <button style={dangerBtn} onClick={() => remove(c)}>حذف</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminsSection({ getAdminToken }) {
  const [admins, setAdmins] = useState([]);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAdminToken();
      if (!token) return;
      const response = await fetch(`${API_BASE}/api/admin/admins`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setAdmins(data.admins || []);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setLoading(false);
    }
  }, [getAdminToken]);

  useEffect(() => { (async () => { await load(); })(); }, [load]);

  const addAdmin = async () => {
    if (!email.trim()) return;
    setBusy(true); setMessage("");
    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_BASE}/api/admin/admins`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setMessage(data.message); setEmail(""); await load();
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  const removeAdmin = async (admin) => {
    if (!window.confirm(`تشيل ${admin.email} من الأدمن؟`)) return;
    setBusy(true); setMessage("");
    try {
      const token = await getAdminToken();
      const response = await fetch(`${API_BASE}/api/admin/admins/${admin.uid}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error");
      setMessage(data.message); await load();
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>الأدمنز الحاليين</h3>
        {loading ? <p>بيحمّل…</p> : admins.length === 0 ? <p>مفيش أدمنز ظاهرين.</p> : (
          <div style={{ display: "grid", gap: 10 }}>
            {admins.map((admin) => (
              <div key={admin.uid} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", background: "#191919", border: "1px solid #383838", borderRadius: 10, padding: "10px 14px" }}>
                <div>
                  <strong>{admin.email}</strong>
                  {admin.isYou && <span style={{ marginInlineStart: 8, color: "#4caf80" }}>(انت)</span>}
                  {admin.isSuperAdmin && <span style={{ marginInlineStart: 8, color: "#e8b64c" }}>الأدمن الأساسي</span>}
                  <div style={{ color: "#aaa", fontSize: 13 }}>آخر دخول: {fmtDate(admin.lastSignInAt)}</div>
                </div>
                {!admin.isYou && !admin.isSuperAdmin && (
                  <button style={dangerBtn} disabled={busy} onClick={() => removeAdmin(admin)}>شيل من الأدمن</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>ضيف أدمن جديد</h3>
        <p style={{ color: "#bbb" }}>لازم يكون عامل حساب في الموقع الأول بنفس الإيميل. بعد ما تضيفه، يخليه يعمل تسجيل خروج ودخول تاني.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input style={{ ...input, flex: 1, minWidth: 220 }} type="email" dir="ltr" placeholder="email@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button style={btn} disabled={busy || !email.trim()} onClick={addAdmin}>ضيف أدمن</button>
        </div>
        {message && <p style={{ marginBottom: 0 }}>{message}</p>}
      </div>
    </div>
  );
}

const slugify = (text) =>
  text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 41);

export function CategoriesSection({ getAdminToken }) {
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/categories`);
        const data = await res.json();
        if (data.success) setTree(data.tree || []);
      } catch { setMessage("معرفتش أجيب التصنيفات."); }
      finally { setLoading(false); }
    })();
  }, []);

  const updateAt = (path, fn) => {
    setTree((prev) => {
      const copy = JSON.parse(JSON.stringify(prev));
      let nodes = copy;
      for (let i = 0; i < path.length - 1; i += 1) nodes = nodes[path[i]].children;
      fn(nodes, path[path.length - 1]);
      return copy;
    });
  };

  const addNode = (parentPath) => {
    const ar = window.prompt("اسم التصنيف بالعربي:");
    if (!ar?.trim()) return;
    const en = window.prompt("الاسم بالإنجليزي (هيتعمل منه اللينك):", "");
    const id = slugify(en || "") || `cat-${Date.now().toString(36)}`;
    if (parentPath.length === 0) {
      setTree((prev) => [...prev, { id, ar: ar.trim(), en: (en || ar).trim() }]);
    } else {
      setTree((prev) => {
        const copy = JSON.parse(JSON.stringify(prev));
        let parent = copy[parentPath[0]];
        for (let i = 1; i < parentPath.length; i += 1) parent = parent.children[parentPath[i]];
        parent.children = [...(parent.children || []), { id, ar: ar.trim(), en: (en || ar).trim() }];
        return copy;
      });
    }
  };

  const renameNode = (path, node) => {
    const ar = window.prompt("الاسم بالعربي:", node.ar);
    if (!ar?.trim()) return;
    const en = window.prompt("الاسم بالإنجليزي:", node.en || "");
    updateAt(path, (nodes, idx) => { nodes[idx].ar = ar.trim(); nodes[idx].en = (en || ar).trim(); });
  };

  const deleteNode = (path, node) => {
    if (!window.confirm(`تحذف «${node.ar}» وكل اللي تحته؟ المنتجات اللي فيه مش هتتحذف بس مش هتظهر في التصنيف ده.`)) return;
    updateAt(path, (nodes, idx) => nodes.splice(idx, 1));
  };

  const save = async () => {
    setBusy(true); setMessage("");
    try {
      const token = await getAdminToken();
      const res = await fetch(`${API_BASE}/api/categories`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ tree }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Error");
      setMessage("اتحفظت ✅ حدّث صفحة المتجر وهتلاقي التصنيفات الجديدة.");
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };

  const renderNodes = (nodes, path) => (
    <div style={{ display: "grid", gap: 8, marginInlineStart: path.length ? 22 : 0 }}>
      {nodes.map((node, idx) => (
        <div key={`${node.id}-${idx}`}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", background: "#191919", border: "1px solid #383838", borderRadius: 10, padding: "8px 12px" }}>
            <strong>{node.ar}</strong>
            <span style={{ color: "#888", fontSize: 13 }}>{node.en} · /{node.id}</span>
            <span style={{ flex: 1 }} />
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 13 }}>
              <input type="checkbox" checked={node.showOnHome === true} onChange={(e) => updateAt([...path, idx], (nodes, i) => { nodes[i].showOnHome = e.target.checked; })} />
              يظهر في الرئيسية
            </label>
            {node.showOnHome && (
              <>
                <label style={{ fontSize: 13 }}>الترتيب <input type="number" min="0" max="999" value={node.homeOrder ?? 0} style={{ width: 60 }} onChange={(e) => updateAt([...path, idx], (nodes, i) => { nodes[i].homeOrder = Number(e.target.value); })} /></label>
                <label style={{ fontSize: 13 }}>عدد المنتجات <input type="number" min="1" max="24" value={node.homeCount ?? 4} style={{ width: 60 }} onChange={(e) => updateAt([...path, idx], (nodes, i) => { nodes[i].homeCount = Number(e.target.value); })} /></label>
              </>
            )}
            <button style={ghostBtn} onClick={() => addNode([...path, idx])}>+ نوع فرعي</button>
            <button style={ghostBtn} onClick={() => renameNode([...path, idx], node)}>عدّل الاسم</button>
            <button style={dangerBtn} onClick={() => deleteNode([...path, idx], node)}>احذف</button>
          </div>
          {node.children?.length > 0 && renderNodes(node.children, [...path, idx])}
        </div>
      ))}
    </div>
  );

  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>تصنيفات المتجر</h3>
        <p style={{ color: "#bbb" }}>ضيف سيكشن جديد أو نوع فرعي تحت أي تصنيف، وبعدين دوس حفظ. ولو علّمت على «يظهر في الرئيسية» هيطلع سيكشن بمنتجاته في الصفحة الرئيسية، وتقدر تتحكم في ترتيبه وعدد المنتجات اللي تظهر فيه.</p>
        {loading ? <p>بيحمّل…</p> : renderNodes(tree, [])}
        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
          <button style={ghostBtn} onClick={() => addNode([])}>+ سيكشن رئيسي جديد</button>
          <button style={btn} disabled={busy} onClick={save}>حفظ التصنيفات</button>
        </div>
        {message && <p style={{ marginBottom: 0 }}>{message}</p>}
      </div>
    </div>
  );
}

// بانر الصفحة الرئيسية من الداشبورد
export function BannerSection({ getAdminToken }) {
  const [form, setForm] = useState({ enabled: false, titleAr: "", titleEn: "", textAr: "", textEn: "", buttonAr: "", buttonEn: "", link: "/shop", image: "", offerEnabled: false, offerTextAr: "", offerTextEn: "", offerEndsAt: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/banner`);
        const data = await res.json();
        if (data.banner) setForm((prev) => ({ ...prev, ...data.banner }));
      } catch { /* فاضي */ }
    })();
  }, []);
  const save = async () => {
    setBusy(true); setMessage("");
    try {
      const token = await getAdminToken();
      const res = await fetch(`${API_BASE}/api/banner`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Error");
      setMessage("اتحفظ البانر ✅ حدّث الصفحة الرئيسية وهتشوفه.");
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };
  const field = (label, key, placeholder = "") => (
    <label style={{ display: "grid", gap: 6 }}>{label}
      <input style={input} value={form[key]} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>بانر الصفحة الرئيسية</h3>
        <p style={{ color: "#bbb" }}>بانر عرض يظهر فوق في الهوم. علّم على إظهار، اكتب العنوان والنص، ارفع صورة وحط اللينك اللي الزرار يودي عليه.</p>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
          <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
          إظهار البانر في الصفحة الرئيسية
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
          {field("العنوان بالعربي", "titleAr", "مثال: كوليكشن التخرج وصل")}
          {field("العنوان بالإنجليزي", "titleEn", "Graduation Collection")}
          {field("النص بالعربي", "textAr")}
          {field("النص بالإنجليزي", "textEn")}
          {field("نص الزرار بالعربي", "buttonAr", "شوف الكوليكشن")}
          {field("نص الزرار بالإنجليزي", "buttonEn", "Shop now")}
          {field("اللينك", "link", "/shop/frames")}
        </div>
        <div style={{ marginTop: 14 }}>
          <label style={{ display: "grid", gap: 6 }}>صورة البانر
            <input type="file" accept="image/*" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) setForm({ ...form, image: await compressImageFile(file) });
            }} />
          </label>
          {form.image && <img src={form.image} alt="" style={{ width: 260, maxWidth: "100%", borderRadius: 12, marginTop: 10, display: "block" }} />}
        </div>
        <div style={{ marginTop: 22, borderTop: "1px solid #383838", paddingTop: 16 }}>
          <h4 style={{ marginTop: 0 }}>عدّاد العرض</h4>
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
            <input type="checkbox" checked={form.offerEnabled} onChange={(e) => setForm({ ...form, offerEnabled: e.target.checked })} />
            إظهار عدّاد العرض في الصفحة الرئيسية
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12 }}>
            {field("نص العرض بالعربي", "offerTextAr", "خصم 30% بيخلص خلال")}
            {field("نص العرض بالإنجليزي", "offerTextEn", "30% off ends in")}
            <label style={{ display: "grid", gap: 6 }}>العرض بيخلص إمتى؟
              <input style={input} type="datetime-local" value={form.offerEndsAt ? form.offerEndsAt.slice(0, 16) : ""} onChange={(e) => setForm({ ...form, offerEndsAt: e.target.value })} />
            </label>
          </div>
        </div>
        <button style={{ ...btn, marginTop: 16 }} disabled={busy} onClick={save}>حفظ البانر والعدّاد</button>
        {message && <p style={{ marginBottom: 0 }}>{message}</p>}
      </div>
    </div>
  );
}

// مراجعة تقييمات العملاء
export function ReviewsSection({ getAdminToken }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const load = async () => {
    try {
      const token = await getAdminToken();
      const res = await fetch(`${API_BASE}/api/reviews/admin/all`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setReviews(data.reviews || []);
    } catch { setMessage("معرفتش أجيب التقييمات."); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const act = async (id, method, body) => {
    const token = await getAdminToken();
    await fetch(`${API_BASE}/api/reviews/admin/${id}${method === "PATCH" ? "/approve" : ""}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    load();
  };
  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>تقييمات العملاء</h3>
        <p style={{ color: "#bbb" }}>التقييم الجديد بيستنى موافقتك قبل ما يظهر في صفحة المنتج.</p>
        {loading ? <p>بيحمّل…</p> : reviews.length === 0 ? <p>لسه مفيش تقييمات.</p> : reviews.map((r) => (
          <div key={r.id} style={{ borderBottom: "1px solid #383838", padding: "12px 0" }}>
            <strong>{r.name}</strong> — {"★".repeat(r.rating)} — <span style={{ color: "#aaa" }}>{r.productCode}</span>
            {r.comment && <p style={{ margin: "6px 0" }}>{r.comment}</p>}
            <div style={{ display: "flex", gap: 8 }}>
              {r.approved
                ? <button style={ghostBtn} onClick={() => act(r.id, "PATCH", { approved: false })}>اخفي</button>
                : <button style={btn} onClick={() => act(r.id, "PATCH", { approved: true })}>وافق وانشر</button>}
              <button style={dangerBtn} onClick={() => window.confirm("تحذف التقييم نهائيًا؟") && act(r.id, "DELETE")}>احذف</button>
              <span style={{ color: r.approved ? "#4caf80" : "#e6a23c" }}>{r.approved ? "منشور" : "مستني موافقة"}</span>
            </div>
          </div>
        ))}
        {message && <p>{message}</p>}
      </div>
    </div>
  );
}

// إعدادات المتجر: شريط إعلان + نصوص الصفحات
export function SiteSection({ getAdminToken }) {
  const [form, setForm] = useState({ announcementEnabled: false, announcementAr: "", announcementEn: "", shippingTextAr: "", returnsTextAr: "", faqTextAr: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/site`);
        const data = await res.json();
        if (data.site) setForm((prev) => ({ ...prev, ...data.site }));
      } catch { /* فاضي */ }
    })();
  }, []);
  const save = async () => {
    setBusy(true); setMessage("");
    try {
      const token = await getAdminToken();
      const res = await fetch(`${API_BASE}/api/site`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Error");
      setMessage("اتحفظت الإعدادات ✅ حدّث الموقع وهتشوفها.");
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  };
  const area = (label, key, hint) => (
    <label style={{ display: "grid", gap: 6 }}>{label}
      <textarea style={{ ...input, minHeight: 110 }} value={form[key]} placeholder={hint} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div style={box}>
        <h3 style={{ marginTop: 0 }}>إعدادات المتجر</h3>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12 }}>
          <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })} />
          إظهار شريط الإعلان فوق الموقع
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 12, marginBottom: 18 }}>
          <label style={{ display: "grid", gap: 6 }}>نص الإعلان بالعربي
            <input style={input} value={form.announcementAr} placeholder="شحن مجاني فوق 1000 جنيه" onChange={(e) => setForm({ ...form, announcementAr: e.target.value })} />
          </label>
          <label style={{ display: "grid", gap: 6 }}>نص الإعلان بالإنجليزي
            <input style={input} value={form.announcementEn} placeholder="Free shipping over 1000 EGP" onChange={(e) => setForm({ ...form, announcementEn: e.target.value })} />
          </label>
        </div>
        <p style={{ color: "#bbb" }}>نصوص الصفحات بالعربي: اكتب النص اللي يعجبك وكل سطر فقرة. لو سيبتها فاضية هتفضل النصوص الافتراضية.</p>
        <div style={{ display: "grid", gap: 14 }}>
          {area("صفحة سياسة الشحن", "shippingTextAr", "سيبها فاضية للنص الافتراضي")}
          {area("صفحة الاسترجاع والاستبدال", "returnsTextAr", "سيبها فاضية للنص الافتراضي")}
          {area("صفحة الأسئلة الشائعة", "faqTextAr", "سيبها فاضية للنص الافتراضي")}
        </div>
        <button style={{ ...btn, marginTop: 16 }} disabled={busy} onClick={save}>حفظ الإعدادات</button>
        {message && <p style={{ marginBottom: 0 }}>{message}</p>}
      </div>
    </div>
  );
}
