import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getIdToken,
  getIdTokenResult,
  signOut,
} from "firebase/auth";

import {
  ArrowLeft,
  Plus,
  TicketPercent,
  RefreshCw,
  Trash2,
  Edit,
  X,
  Check,
  Power,
  CalendarDays,
  Percent,
  Banknote,
} from "lucide-react";

import { auth } from "../../firebase/firebase";

import { API_BASE } from "../../config/api";
import { useCategories } from "../../hooks/useCategories";

const API_URL = `${API_BASE}/api/coupons`;

const initialForm = {
  code: "",
  discountType: "percentage",
  discountValue: "",
  minimumOrder: 0,
  usageLimit: 0,
  startDate: "",
  expiryDate: "",
  category: "",
};

export default function AdminCoupons() {
  const categoryTree = useCategories();
  const navigate = useNavigate();

  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingCode, setEditingCode] = useState(null);
  const [formData, setFormData] = useState(initialForm);

  // ADMIN TOKEN
  const getAdminToken = async () => {
    const user = auth.currentUser;

    if (!user) {
      navigate("/admin/login");
      return null;
    }

    const tokenResult = await getIdTokenResult(user, true);

    if (tokenResult.claims.admin !== true) {
      await signOut(auth);
      navigate("/admin/login");
      return null;
    }

    return getIdToken(user);
  };

  // FETCH COUPONS
  const fetchCoupons = async () => {
    try {
      setLoading(true);
      setError("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(`${API_URL}/admin/all`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load coupons");
      }

      setCoupons(data.coupons || []);
    } catch (err) {
      console.error("Fetch Coupons Error:", err);
      setError(err.message || "Failed to load coupons");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  // HANDLE FORM INPUTS
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // OPEN CREATE FORM
  const openCreateForm = () => {
    setEditingCode(null);
    setFormData(initialForm);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // OPEN EDIT FORM
  const openEditForm = (coupon) => {
    setEditingCode(coupon.code);

    setFormData({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minimumOrder: coupon.minimumOrder || 0,
      usageLimit: coupon.usageLimit || 0,
      startDate: coupon.startDate
        ? new Date(coupon.startDate).toISOString().slice(0, 16)
        : "",
      expiryDate: coupon.expiryDate
        ? new Date(coupon.expiryDate).toISOString().slice(0, 16)
        : "",
      category: coupon.category || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // SAVE COUPON
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving) return;

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      const payload = {
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue || 0),
        category: formData.category || "",
        minimumOrder: Number(formData.minimumOrder),
        usageLimit: Number(formData.usageLimit),
        startDate: formData.startDate
          ? new Date(formData.startDate).toISOString()
          : null,
        expiryDate: formData.expiryDate
          ? new Date(formData.expiryDate).toISOString()
          : null,
      };

      if (!editingCode) {
        payload.code = formData.code.trim().toUpperCase();
      }

      const url = editingCode
        ? `${API_URL}/admin/${encodeURIComponent(editingCode)}`
        : `${API_URL}/admin`;

      const response = await fetch(url, {
        method: editingCode ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save coupon");
      }

      setSuccess(
        editingCode
          ? "Coupon updated successfully"
          : "Coupon created successfully"
      );

      setShowForm(false);
      setFormData(initialForm);
      setEditingCode(null);

      await fetchCoupons();
    } catch (err) {
      console.error("Save Coupon Error:", err);
      setError(err.message || "Failed to save coupon");
    } finally {
      setSaving(false);
    }
  };

  // TOGGLE COUPON STATUS
  const toggleCoupon = async (coupon) => {
    try {
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/admin/${encodeURIComponent(coupon.code)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            active: !coupon.active,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update coupon");
      }

      setSuccess("Coupon status updated successfully");

      await fetchCoupons();
    } catch (err) {
      console.error("Toggle Coupon Error:", err);
      setError(err.message || "Failed to update coupon");
    }
  };

  // DELETE COUPON
  const deleteCoupon = async (code) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete coupon ${code}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/admin/${encodeURIComponent(code)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to delete coupon");
      }

      setSuccess("Coupon deleted successfully");

      await fetchCoupons();
    } catch (err) {
      console.error("Delete Coupon Error:", err);
      setError(err.message || "Failed to delete coupon");
    }
  };

  // FORMAT DATE
  const formatDate = (date) => {
    if (!date) return "No date";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "Invalid date";

    return value.toLocaleDateString("en-EG");
  };

  // FORMAT DISCOUNT
  const formatDiscount = (coupon) => {
    if (coupon.discountType === "freeShipping") return "شحن مجاني";
    const base = coupon.discountType === "percentage"
      ? `${coupon.discountValue}%`
      : `${coupon.discountValue} EGP`;
    return coupon.category ? `${base} (${coupon.category})` : base;
  };

  // STATS
  const activeCoupons = coupons.filter(
    (coupon) => coupon.active
  ).length;

  const inactiveCoupons = coupons.length - activeCoupons;

  return (
    <div className="coupons-page">

      <style>{`
        * {
          box-sizing: border-box;
        }

        .coupons-page {
          min-height: 100vh;
          background: #202020;
          color: #f7f5f2;
          font-family: Arial, sans-serif;
          padding-bottom: 50px;
        }

        .coupons-header {
          min-height: 76px;
          padding: 15px 5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          background: #292929;
          border-bottom: 1px solid #414141;
        }

        .coupons-brand {
          font-size: 24px;
          font-weight: bold;
          letter-spacing: 5px;
        }

        .coupons-brand span {
          display: block;
          color: #aaa;
          font-size: 10px;
          letter-spacing: 3px;
          margin-top: 5px;
        }

        .coupons-header-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .coupon-btn {
          border: 1px solid #505050;
          background: #333;
          color: white;
          padding: 10px 15px;
          border-radius: 7px;
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-size: 13px;
        }

        .coupon-btn:hover {
          background: #641e2b;
        }

        .coupon-btn-primary {
          background: #641e2b;
          border-color: #641e2b;
        }

        .coupon-btn-primary:hover {
          background: #8b2635;
        }

        .coupons-content {
          max-width: 1400px;
          margin: auto;
          padding: 40px 5%;
        }

        .coupons-heading {
          margin-bottom: 30px;
        }

        .coupons-heading h1 {
          font-size: 28px;
          margin: 0 0 8px;
        }

        .coupons-heading p {
          color: #aaa;
          margin: 0;
          font-size: 14px;
        }

        .coupon-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 18px;
          margin-bottom: 30px;
        }

        .coupon-stat {
          padding: 22px;
          background: #292929;
          border: 1px solid #414141;
          border-radius: 12px;
        }

        .coupon-stat span {
          color: #aaa;
          font-size: 13px;
        }

        .coupon-stat h2 {
          font-size: 28px;
          margin: 15px 0 0;
        }

        .coupon-section {
          background: #292929;
          border: 1px solid #414141;
          border-radius: 12px;
          overflow: hidden;
        }

        .coupon-section-header {
          padding: 22px;
          border-bottom: 1px solid #414141;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
        }

        .coupon-section-header h2 {
          margin: 0;
          font-size: 19px;
        }

        .coupon-table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .coupon-table {
          width: 100%;
          min-width: 900px;
          border-collapse: collapse;
        }

        .coupon-table th,
        .coupon-table td {
          padding: 17px 20px;
          border-bottom: 1px solid #414141;
          text-align: left;
          font-size: 13px;
          white-space: nowrap;
        }

        .coupon-table th {
          background: #252525;
          color: #aaa;
          font-weight: 500;
        }

        .coupon-code {
          color: #d89aa5;
          font-weight: bold;
          letter-spacing: 1px;
        }

        .coupon-status {
          display: inline-block;
          padding: 6px 10px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: bold;
        }

        .coupon-status.active {
          background: rgba(76, 175, 128, .15);
          color: #4caf80;
        }

        .coupon-status.inactive {
          background: rgba(228, 91, 91, .15);
          color: #e45b5b;
        }

        .coupon-actions {
          display: flex;
          gap: 7px;
        }

        .coupon-action {
          width: 33px;
          height: 33px;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #505050;
          background: #333;
          color: white;
          border-radius: 6px;
          cursor: pointer;
        }

        .coupon-action:hover {
          background: #641e2b;
        }

        .coupon-action.delete:hover {
          background: #a52a2a;
        }

        .coupon-loading,
        .coupon-empty {
          text-align: center;
          padding: 60px 20px;
          color: #aaa;
        }

        .coupon-message {
          padding: 13px 15px;
          border-radius: 7px;
          margin-bottom: 18px;
          font-size: 13px;
        }

        .coupon-error {
          color: #ff8585;
          background: rgba(220, 50, 50, .12);
          border: 1px solid rgba(220, 50, 50, .3);
        }

        .coupon-success {
          color: #4caf80;
          background: rgba(76, 175, 128, .12);
          border: 1px solid rgba(76, 175, 128, .3);
        }

        .coupon-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(0,0,0,.8);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .coupon-modal {
          width: 100%;
          max-width: 600px;
          max-height: 90vh;
          overflow-y: auto;
          background: #292929;
          border: 1px solid #505050;
          border-radius: 13px;
          padding: 25px;
        }

        .coupon-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 25px;
        }

        .coupon-modal-header h2 {
          margin: 0;
          font-size: 21px;
        }

        .coupon-close {
          border: none;
          background: transparent;
          color: white;
          cursor: pointer;
        }

        .coupon-form {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 18px;
        }

        .coupon-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .coupon-field.full {
          grid-column: 1 / -1;
        }

        .coupon-field label {
          font-size: 13px;
          color: #ccc;
        }

        .coupon-field input,
        .coupon-field select {
          width: 100%;
          padding: 12px;
          background: #202020;
          border: 1px solid #505050;
          border-radius: 7px;
          color: white;
          outline: none;
          font-size: 13px;
        }

        .coupon-field input:focus,
        .coupon-field select:focus {
          border-color: #8b2635;
        }

        .coupon-form-actions {
          grid-column: 1 / -1;
          display: flex;
          gap: 10px;
          margin-top: 10px;
        }

        .coupon-form-actions button {
          flex: 1;
          justify-content: center;
        }

        @media(max-width: 700px) {
          .coupons-header {
            align-items: flex-start;
            flex-direction: column;
          }

          .coupon-stats {
            grid-template-columns: 1fr;
          }

          .coupon-form {
            grid-template-columns: 1fr;
          }

          .coupon-field.full {
            grid-column: auto;
          }

          .coupon-content {
            padding: 25px 15px;
          }
        }
      `}</style>

      {/* HEADER */}

      <header className="coupons-header">

        <div className="coupons-brand">
          NOVELLE
          <span>COUPONS MANAGEMENT</span>
        </div>

        <div className="coupons-header-actions">

          <button
            className="coupon-btn"
            onClick={() => navigate("/admin/dashboard")}
          >
            <ArrowLeft size={16} />
            Dashboard
          </button>

          <button
            className="coupon-btn"
            onClick={fetchCoupons}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            className="coupon-btn coupon-btn-primary"
            onClick={openCreateForm}
          >
            <Plus size={17} />
            Create Coupon
          </button>

        </div>

      </header>

      <main className="coupons-content">

        {/* HEADING */}

        <div className="coupons-heading">
          <h1>Coupons Management</h1>
          <p>Create and manage your store discount codes.</p>
        </div>

        {/* MESSAGES */}

        {error && (
          <div className="coupon-message coupon-error">
            {error}
          </div>
        )}

        {success && (
          <div className="coupon-message coupon-success">
            {success}
          </div>
        )}

        {/* STATS */}

        <div className="coupon-stats">

          <div className="coupon-stat">
            <span>Total Coupons</span>
            <h2>{coupons.length}</h2>
          </div>

          <div className="coupon-stat">
            <span>Active Coupons</span>
            <h2>{activeCoupons}</h2>
          </div>

          <div className="coupon-stat">
            <span>Inactive Coupons</span>
            <h2>{inactiveCoupons}</h2>
          </div>

        </div>

        {/* COUPONS TABLE */}

        <section className="coupon-section">

          <div className="coupon-section-header">
            <h2>All Coupons</h2>
            <TicketPercent size={22} color="#c17b88" />
          </div>

          {loading ? (
            <div className="coupon-loading">
              <RefreshCw size={28} />
              <p>Loading coupons...</p>
            </div>
          ) : coupons.length === 0 ? (
            <div className="coupon-empty">
              <TicketPercent size={40} />
              <p>No coupons created yet.</p>
            </div>
          ) : (
            <div className="coupon-table-wrapper">

              <table className="coupon-table">

                <thead>
                  <tr>
                    <th>Coupon Code</th>
                    <th>Discount</th>
                    <th>Minimum Order</th>
                    <th>Usage</th>
                    <th>Expiry Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {coupons.map((coupon) => (
                    <tr key={coupon.code}>

                      <td className="coupon-code">
                        {coupon.code}
                      </td>

                      <td>
                        {formatDiscount(coupon)}
                      </td>

                      <td>
                        {coupon.minimumOrder || 0} EGP
                      </td>

                      <td>
                        {coupon.usageCount || 0}
                        {" / "}
                        {coupon.usageLimit || "Unlimited"}
                      </td>

                      <td>
                        {formatDate(coupon.expiryDate)}
                      </td>

                      <td>
                        <span
                          className={`coupon-status ${
                            coupon.active ? "active" : "inactive"
                          }`}
                        >
                          {coupon.active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td>
                        <div className="coupon-actions">

                          <button
                            className="coupon-action"
                            title="Edit"
                            onClick={() => openEditForm(coupon)}
                          >
                            <Edit size={15} />
                          </button>

                          <button
                            className="coupon-action"
                            title="Activate / Deactivate"
                            onClick={() => toggleCoupon(coupon)}
                          >
                            <Power size={15} />
                          </button>

                          <button
                            className="coupon-action delete"
                            title="Delete"
                            onClick={() => deleteCoupon(coupon.code)}
                          >
                            <Trash2 size={15} />
                          </button>

                        </div>
                      </td>

                    </tr>
                  ))}
                </tbody>

              </table>

            </div>
          )}

        </section>

      </main>

      {/* CREATE / EDIT MODAL */}

      {showForm && (
        <div
          className="coupon-modal-overlay"
          onClick={() => setShowForm(false)}
        >

          <div
            className="coupon-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="coupon-modal-header">

              <h2>
                {editingCode ? "Edit Coupon" : "Create New Coupon"}
              </h2>

              <button
                className="coupon-close"
                onClick={() => setShowForm(false)}
              >
                <X size={22} />
              </button>

            </div>

            <form
              className="coupon-form"
              onSubmit={handleSubmit}
            >

              {/* CODE */}

              <div className="coupon-field full">
                <label>Coupon Code</label>

                <input
                  type="text"
                  name="code"
                  value={formData.code}
                  onChange={handleChange}
                  placeholder="Example: NOVELLE20"
                  disabled={Boolean(editingCode)}
                  required
                  minLength={3}
                  maxLength={30}
                />
              </div>

              {/* DISCOUNT TYPE */}

              <div className="coupon-field">
                <label>Discount Type</label>

                <select
                  name="discountType"
                  value={formData.discountType}
                  onChange={handleChange}
                  required
                >
                  <option value="percentage">
                    Percentage (%)
                  </option>

                  <option value="fixed">
                    Fixed Amount (EGP)
                  </option>

                  <option value="freeShipping">
                    شحن مجاني
                  </option>
                </select>
              </div>

              {/* DISCOUNT VALUE */}

              <div className="coupon-field">
                <label>
                  {formData.discountType === "percentage"
                    ? "Discount Percentage"
                    : "Discount Amount"}
                </label>

                <input
                  type="number"
                  name="discountValue"
                  value={formData.discountValue}
                  onChange={handleChange}
                  placeholder="Enter discount value"
                  min="0.01"
                  max={
                    formData.discountType === "percentage"
                      ? 100
                      : undefined
                  }
                  step="0.01"
                  required={formData.discountType !== "freeShipping"}
                  disabled={formData.discountType === "freeShipping"}
                />
              </div>

              <div className="coupon-field">
                <label>مخصص لتصنيف (اختياري)</label>
                <select name="category" value={formData.category} onChange={handleChange}>
                  <option value="">كل المنتجات</option>
                  {categoryTree.map((node) => (
                    <option key={node.id} value={node.id}>{node.ar} بس</option>
                  ))}
                </select>
              </div>

              {/* MINIMUM ORDER */}

              <div className="coupon-field">
                <label>Minimum Order (EGP)</label>

                <input
                  type="number"
                  name="minimumOrder"
                  value={formData.minimumOrder}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  required
                />
              </div>

              {/* USAGE LIMIT */}

              <div className="coupon-field">
                <label>
                  Usage Limit (0 = Unlimited)
                </label>

                <input
                  type="number"
                  name="usageLimit"
                  value={formData.usageLimit}
                  onChange={handleChange}
                  min="0"
                  step="1"
                  required
                />
              </div>

              {/* START DATE */}

              <div className="coupon-field">
                <label>Start Date</label>

                <input
                  type="datetime-local"
                  name="startDate"
                  value={formData.startDate}
                  onChange={handleChange}
                />
              </div>

              {/* EXPIRY DATE */}

              <div className="coupon-field">
                <label>Expiry Date</label>

                <input
                  type="datetime-local"
                  name="expiryDate"
                  value={formData.expiryDate}
                  onChange={handleChange}
                />
              </div>

              {/* ACTIONS */}

              <div className="coupon-form-actions">

                <button
                  type="button"
                  className="coupon-btn"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="coupon-btn coupon-btn-primary"
                  disabled={saving}
                >
                  {saving ? (
                    <RefreshCw size={16} />
                  ) : (
                    <Check size={16} />
                  )}

                  {saving
                    ? "Saving..."
                    : editingCode
                      ? "Save Changes"
                      : "Create Coupon"}
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </div>
  );
}