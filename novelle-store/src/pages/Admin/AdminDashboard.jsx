import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  getIdToken,
  getIdTokenResult,
  signOut,
} from "firebase/auth";

import {
  LayoutDashboard,
  ShoppingBag,
  RefreshCw,
  LogOut,
  Package,
  TicketPercent,
  Clock,
  CheckCircle,
  Truck,
  Eye,
  X,
  Users,
  BarChart3,
  Settings,
  Menu,
  MapPin,
  Wallet,
  ChevronRight,
  Trash2,
} from "lucide-react";

import { auth } from "../../firebase/firebase";

import { API_BASE } from "../../config/api";
import { AccountsSection, AdminsSection, BannerSection, CategoriesSection, CollectionsSection, ReviewsSection, SiteSection } from "./AdminV8Sections";
import { exportCsv } from "../../utils/exportCsv";

const API_URL = `${API_BASE}/api/admin`;
const SHIPPING_API = `${API_BASE}/api/admin/shipping`;

const statuses = {
  pending: { label: "Pending", color: "#e6a23c" },
  confirmed: { label: "Confirmed", color: "#4da6ff" },
  shipped: { label: "Shipped", color: "#a78bfa" },
  delivered: { label: "Delivered", color: "#4caf80" },
  cancelled: { label: "Cancelled", color: "#e45b5b" },
};

const navigation = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "products", label: "Products", icon: Package },
  { id: "customers", label: "Customers", icon: Users },
  { id: "accounts", label: "الحسابات المسجلة", icon: Users },
  { id: "collections", label: "المجموعات", icon: Package },
  { id: "admins", label: "الأدمنز", icon: Users },
  { id: "categories", label: "التصنيفات", icon: Package },
  { id: "banner", label: "بانر الهوم", icon: Package },
  { id: "reviews", label: "التقييمات", icon: Package },
  { id: "site", label: "إعدادات المتجر", icon: Settings },
  { id: "coupons", label: "Coupons", icon: TicketPercent },
  { id: "shipping", label: "Shipping", icon: Truck },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function AdminDashboard() {
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const [updatingId, setUpdatingId] = useState(null);
  const [updatingDepositId, setUpdatingDepositId] = useState(null);

  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ADMIN AUTHENTICATION

  const getAdminToken = async () => {
    const user = auth.currentUser;

    if (!user) {
      navigate("/admin/login");
      return null;
    }

    const tokenResult = await getIdTokenResult(user);

    if (tokenResult.claims.admin !== true) {
      await signOut(auth);
      navigate("/admin/login");
      return null;
    }

    return getIdToken(user);
  };

  // FETCH ORDERS

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(`${API_URL}/orders`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load orders.");
      }

      setOrders(data.orders || []);
      try {
        const pRes = await fetch(`${API_BASE}/api/products/admin/all`, { headers: { Authorization: `Bearer ${token}` } });
        const pData = await pRes.json();
        setLowStock((pData.products || []).filter((p) => p.active && Number(p.stock ?? 0) <= 5));
      } catch { /* تنبيهات اختيارية */ }
    } catch (err) {
      console.error("Fetch Orders Error:", err);
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // UPDATE ORDER STATUS

  const updateOrderStatus = async (orderId, status) => {
    try {
      setUpdatingId(orderId);
      setError("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/orders/${orderId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update status.");
      }

      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId ? { ...order, status } : order
        )
      );

      setSelectedOrder((previous) =>
        previous?.id === orderId
          ? { ...previous, status }
          : previous
      );
    } catch (err) {
      console.error("Update Status Error:", err);
      setError(err.message || "Failed to update order.");
    } finally {
      setUpdatingId(null);
    }
  };

  // DELETE ORDER FOREVER
  const deleteOrder = async (orderId) => {
    if (!window.confirm("تحذف الطلب ده نهائيًا؟ هيتمسح من الداشبورد وقاعدة البيانات ومش هيرجع.")) return;
    try {
      setUpdatingId(orderId); setError("");
      const token = await getAdminToken();
      if (!token) return;
      const response = await fetch(`${API_URL}/orders/${orderId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "معرفتش أحذف الطلب.");
      setOrders((previous) => previous.filter((order) => order.id !== orderId));
      setSelectedOrder((previous) => (previous?.id === orderId ? null : previous));
    } catch (err) { setError(err.message || "معرفتش أحذف الطلب."); }
    finally { setUpdatingId(null); }
  };

  // UPDATE DEPOSIT STATUS

  const updateDepositStatus = async (orderId, depositStatus) => {
    try {
      setUpdatingDepositId(orderId);
      setError("");

      const token = await getAdminToken();

      if (!token) return;

      const response = await fetch(
        `${API_URL}/orders/${orderId}/deposit`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ depositStatus }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to update deposit.");
      }

      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId
            ? { ...order, depositStatus }
            : order
        )
      );

      setSelectedOrder((previous) =>
        previous?.id === orderId
          ? { ...previous, depositStatus }
          : previous
      );
    } catch (err) {
      console.error("Update Deposit Error:", err);
      setError(err.message || "Failed to update deposit.");
    } finally {
      setUpdatingDepositId(null);
    }
  };

  // LOGOUT

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/admin/login");
  };

  // HELPERS

  const formatDate = (date) => {
    if (!date) return "N/A";

    const value = date._seconds
      ? new Date(date._seconds * 1000)
      : new Date(date);

    if (Number.isNaN(value.getTime())) return "N/A";

    return value.toLocaleString("en-EG");
  };

  const formatPrice = (price) => {
    return `${Number(price || 0).toLocaleString("en-EG")} EGP`;
  };

  // DASHBOARD STATISTICS

  const totalRevenue = orders
    .filter((order) => order.status !== "cancelled")
    .reduce(
      (total, order) => total + Number(order.total || 0),
      0
    );

  const pendingOrders = orders.filter(
    (order) => order.status === "pending"
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.status === "delivered"
  ).length;

  const confirmedDeposits = orders.filter(
    (order) => order.depositStatus === "paid"
  ).length;

  const totalCustomers = new Set(
    orders
      .map((order) => order.customer?.phone)
      .filter(Boolean)
  ).size;

  // NAVIGATION

  const handleNavigation = (section) => {
    if (section === "products") {
      navigate("/admin/products");
      return;
    }

    if (section === "coupons") {
      navigate("/admin/coupons");
      return;
    }

    setActiveSection(section);
    setSidebarOpen(false);
  };

  const sectionTitles = {
    dashboard: "Dashboard Overview",
    orders: "Orders Management",
    customers: "Customers Management",
    accounts: "الحسابات المسجلة",
    collections: "المجموعات",
    admins: "الأدمنز",
    categories: "التصنيفات",
    banner: "بانر الصفحة الرئيسية",
    reviews: "تقييمات العملاء",
    site: "إعدادات المتجر",
    shipping: "Shipping Management",
    analytics: "Store Analytics",
    settings: "Store Settings",
  };

  const ComingSoon = ({ title, description, icon: Icon }) => (
    <div className="coming-soon">
      <div className="coming-icon">
        <Icon size={34} />
      </div>

      <h2>{title}</h2>
      <p>{description}</p>
      <span>MODULE UNDER DEVELOPMENT</span>
    </div>
  );

  return (
    <div className="novelle-admin">
      <style>{`
        * {
          box-sizing: border-box;
        }

        .novelle-admin {
          min-height: 100vh;
          background: #191919;
          color: #f7f5f2;
          font-family: Arial, sans-serif;
        }

        .admin-sidebar {
          position: fixed;
          top: 0;
          left: 0;
          bottom: 0;
          width: 250px;
          background: #222;
          border-right: 1px solid #383838;
          padding: 28px 17px;
          z-index: 100;
          display: flex;
          flex-direction: column;
        }

        .admin-logo {
          padding: 0 12px 35px;
          border-bottom: 1px solid #383838;
          margin-bottom: 25px;
        }

        .admin-logo h2 {
          margin: 0;
          font-size: 25px;
          letter-spacing: 5px;
        }

        .admin-logo span {
          display: block;
          color: #b77b86;
          font-size: 10px;
          letter-spacing: 3px;
          margin-top: 7px;
        }

        .sidebar-label {
          color: #777;
          font-size: 10px;
          letter-spacing: 2px;
          padding: 0 12px;
          margin-bottom: 12px;
        }

        .sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .sidebar-link {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 13px 14px;
          border: none;
          border-radius: 8px;
          color: #aaa;
          background: transparent;
          font-size: 13px;
          text-align: left;
          cursor: pointer;
          transition: .2s;
        }

        .sidebar-link:hover {
          background: #303030;
          color: white;
        }

        .sidebar-link.active {
          background: #642b37;
          color: white;
        }

        .sidebar-bottom {
          margin-top: auto;
          border-top: 1px solid #383838;
          padding-top: 18px;
        }

        .admin-main {
          margin-left: 250px;
          min-height: 100vh;
        }

        .admin-topbar {
          height: 76px;
          background: #222;
          border-bottom: 1px solid #383838;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 35px;
          gap: 15px;
        }

        .topbar-title {
          font-size: 14px;
          color: #ddd;
        }

        .topbar-actions {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .admin-btn {
          border: 1px solid #444;
          background: #303030;
          color: white;
          padding: 10px 13px;
          border-radius: 7px;
          display: flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          font-size: 12px;
        }

        .admin-btn:hover {
          background: #642b37;
        }

        .admin-content {
          max-width: 1500px;
          margin: auto;
          padding: 35px;
        }

        .admin-heading {
          margin-bottom: 28px;
        }

        .admin-heading h1 {
          font-size: 27px;
          margin: 0 0 8px;
        }

        .admin-heading p {
          color: #999;
          margin: 0;
          font-size: 13px;
        }

        .admin-error {
          background: rgba(220, 50, 50, .12);
          color: #ff8585;
          border: 1px solid rgba(220, 50, 50, .3);
          padding: 13px;
          border-radius: 8px;
          margin-bottom: 20px;
        }

        .admin-stats {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 17px;
          margin-bottom: 30px;
        }

        .admin-stat {
          background: #242424;
          border: 1px solid #383838;
          border-radius: 11px;
          padding: 21px;
        }

        .admin-stat-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          color: #999;
          font-size: 12px;
        }

        .admin-stat-value {
          font-size: 25px;
          font-weight: bold;
          margin-top: 17px;
        }

        .admin-orders-section {
          background: #242424;
          border: 1px solid #383838;
          border-radius: 11px;
          overflow: hidden;
        }

        .admin-section-header {
          padding: 21px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid #383838;
        }

        .admin-section-header h2 {
          margin: 0;
          font-size: 17px;
        }

        .admin-table-wrapper {
          width: 100%;
          overflow-x: auto;
        }

        .admin-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 850px;
        }

        .admin-table th,
        .admin-table td {
          padding: 16px;
          text-align: left;
          border-bottom: 1px solid #383838;
          font-size: 12px;
        }

        .admin-table th {
          color: #999;
          font-weight: 500;
          background: #202020;
        }

        .admin-table td {
          color: #eee;
        }

        .order-id {
          color: #c17b88 !important;
          font-weight: bold;
        }

        .status-badge {
          display: inline-flex;
          padding: 7px 10px;
          border-radius: 20px;
          font-size: 11px;
          font-weight: bold;
          background: rgba(255,255,255,.06);
          white-space: nowrap;
        }

        .status-select {
          background: #202020;
          color: white;
          border: 1px solid #505050;
          border-radius: 6px;
          padding: 8px;
          font-size: 12px;
        }

        .view-order-btn {
          background: #642b37;
          color: white;
          border: none;
          padding: 8px 11px;
          border-radius: 6px;
          cursor: pointer;
        }

        .view-order-btn:disabled {
          opacity: .4;
          cursor: not-allowed;
        }

        .admin-loading,
        .admin-empty {
          padding: 55px 20px;
          text-align: center;
          color: #aaa;
        }

        .admin-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(0,0,0,.78);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }

        .admin-modal {
          background: #252525;
          border: 1px solid #444;
          border-radius: 13px;
          width: 100%;
          max-width: 620px;
          max-height: 88vh;
          overflow-y: auto;
          padding: 25px;
        }

        .admin-modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .admin-modal-header h2 {
          margin: 0;
          font-size: 20px;
        }

        .admin-close {
          border: none;
          background: transparent;
          color: white;
          cursor: pointer;
        }

        .admin-detail {
          padding: 13px 0;
          border-bottom: 1px solid #414141;
          font-size: 13px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .admin-detail strong {
          color: #c17b88;
          display: block;
          margin-bottom: 4px;
        }

        .admin-items {
          padding-left: 20px;
          color: #ddd;
        }

        .deposit-box {
          background: #1e1e1e;
          padding: 15px;
          border-radius: 9px;
          margin-top: 10px;
        }

        .deposit-row {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          font-size: 13px;
        }

        .deposit-action {
          width: 100%;
          border: none;
          border-radius: 7px;
          padding: 11px;
          background: #286b4d;
          color: white;
          cursor: pointer;
          margin-top: 10px;
        }

        .deposit-action.undo {
          background: #642b37;
        }

        .coming-soon {
          min-height: 400px;
          background: #242424;
          border: 1px solid #383838;
          border-radius: 12px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          text-align: center;
          padding: 30px;
        }

        .coming-icon {
          width: 75px;
          height: 75px;
          border-radius: 50%;
          background: #642b37;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          margin-bottom: 20px;
        }

        .coming-soon h2 {
          margin: 0 0 10px;
        }

        .coming-soon p {
          color: #999;
          max-width: 400px;
          line-height: 1.7;
          font-size: 13px;
        }

        .coming-soon span {
          color: #c17b88;
          font-size: 10px;
          letter-spacing: 2px;
          margin-top: 15px;
        }

        .mobile-menu-btn {
          display: none;
          border: 1px solid #444;
          color: white;
          background: #303030;
          padding: 9px;
          border-radius: 7px;
        }

        @media (max-width: 1100px) {
          .admin-stats {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 750px) {
          .admin-sidebar {
            transform: translateX(-100%);
            transition: transform .25s;
          }

          .admin-sidebar.open {
            transform: translateX(0);
          }

          .admin-main {
            margin-left: 0;
          }

          .mobile-menu-btn {
            display: flex;
          }

          .admin-topbar {
            padding: 0 15px;
          }

          .admin-content {
            padding: 25px 15px;
          }

          .topbar-title {
            display: none;
          }

          .admin-btn span {
            display: none;
          }
        }

        @media (max-width: 480px) {
          .admin-stats {
            grid-template-columns: 1fr 1fr;
            gap: 9px;
          }

          .admin-stat {
            padding: 14px;
          }

          .admin-stat-value {
            font-size: 19px;
          }

          .admin-heading h1 {
            font-size: 22px;
          }
        }
      `}</style>

      {/* SIDEBAR */}

      <aside className={`admin-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="admin-logo">
          <h2>NOVELLE</h2>
          <span>ADMIN PANEL</span>
        </div>

        <div className="sidebar-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`sidebar-link ${
                  activeSection === item.id ? "active" : ""
                }`}
                onClick={() => handleNavigation(item.id)}
              >
                <Icon size={18} />
                {item.label}

                <ChevronRight
                  size={15}
                  style={{ marginLeft: "auto", opacity: 0.5 }}
                />
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="sidebar-link" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <main className="admin-main">
        <header className="admin-topbar">
          <button
            className="mobile-menu-btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <Menu size={20} />
          </button>

          <div className="topbar-title">
            NOVELLE / {sectionTitles[activeSection]}
          </div>

          <div className="topbar-actions">
            <button
              className="admin-btn"
              onClick={fetchOrders}
              disabled={loading}
            >
              <RefreshCw size={15} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <div className="admin-content">
          {error && (
            <div className="admin-error">
              {error}
            </div>
          )}

          {/* DASHBOARD */}

          {activeSection === "dashboard" && (
            <>
              {(pendingOrders > 0 || lowStock.length > 0) && (
                <div dir="rtl" style={{ background: "#3a2a12", border: "1px solid #e6a23c", borderRadius: 12, padding: 16, marginBottom: 16, textAlign: "right" }}>
                  <strong>تنبيهات:</strong>
                  {pendingOrders > 0 && <div>عندك {pendingOrders} طلب جديد مستني التأكيد.</div>}
                  {lowStock.length > 0 && <div>{lowStock.length} منتج مخزونه 5 أو أقل: {lowStock.slice(0, 5).map((p) => `${p.nameAr || p.name} (${p.stock ?? 0})`).join("، ")}{lowStock.length > 5 ? "…" : ""}</div>}
                </div>
              )}
              <div style={{ display: "flex", gap: 10, marginBottom: 16 }} dir="rtl">
                <button className="admin-btn" onClick={() => exportCsv("novelle-orders.csv", [
                  ["رقم الطلب", "العميل", "التليفون", "المحافظة", "الإجمالي", "الحالة", "التاريخ"],
                  ...orders.map((o) => [o.id, o.customer?.fullName || "", o.customer?.phone || "", o.customer?.governorate || "", o.total || 0, o.status || "", formatDate(o.createdAt)]),
                ])}>تصدير الطلبات Excel</button>
              </div>
              <div className="admin-heading">
                <h1>Dashboard Overview</h1>
                <p>
                  Welcome to your NOVELLE store management panel.
                </p>
              </div>

              <div className="admin-stats">
                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Total Orders
                    <ShoppingBag size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {orders.length}
                  </div>
                </div>

                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Pending Orders
                    <Clock size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {pendingOrders}
                  </div>
                </div>

                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Delivered Orders
                    <CheckCircle size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {deliveredOrders}
                  </div>
                </div>

                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Order Value
                    <Wallet size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {formatPrice(totalRevenue)}
                  </div>
                </div>
              </div>

              <div className="admin-stats">
                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Unique Customers
                    <Users size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {totalCustomers}
                  </div>
                </div>

                <div className="admin-stat">
                  <div className="admin-stat-top">
                    Confirmed Deposits
                    <CheckCircle size={19} />
                  </div>
                  <div className="admin-stat-value">
                    {confirmedDeposits}
                  </div>
                </div>
              </div>

              <OrdersTable
                orders={orders.slice(0, 5)}
                loading={loading}
                formatPrice={formatPrice}
                formatDate={formatDate}
                updateOrderStatus={updateOrderStatus}
                deleteOrder={deleteOrder}
                updatingId={updatingId}
                setSelectedOrder={setSelectedOrder}
                title="Recent Orders"
              />
            </>
          )}

          {/* ORDERS */}

          {activeSection === "orders" && (
            <>
              <div className="admin-heading">
                <h1>Orders Management</h1>
                <p>View and manage all customer orders.</p>
              </div>

              <OrdersTable
                orders={orders}
                loading={loading}
                formatPrice={formatPrice}
                formatDate={formatDate}
                updateOrderStatus={updateOrderStatus}
                deleteOrder={deleteOrder}
                updatingId={updatingId}
                setSelectedOrder={setSelectedOrder}
                title="All Orders"
              />
            </>
          )}
                    {/* CUSTOMERS */}

          {activeSection === "customers" && (
            <>
              <div className="admin-heading">
                <h1>Customers Management</h1>
                <p>
                  View your customers and track their purchase activity.
                </p>
              </div>

              <CustomersTable
                orders={orders}
                formatPrice={formatPrice}
                formatDate={formatDate}
              />
            </>
          )}

          {/* الحسابات المسجلة */}
          {activeSection === "accounts" && (
            <AccountsSection getAdminToken={getAdminToken} />
          )}

          {/* المجموعات */}
          {activeSection === "collections" && (
            <CollectionsSection getAdminToken={getAdminToken} />
          )}

          {activeSection === "categories" && (
            <CategoriesSection getAdminToken={getAdminToken} />
          )}

          {activeSection === "banner" && (
            <BannerSection getAdminToken={getAdminToken} />
          )}

          {activeSection === "reviews" && (
            <ReviewsSection getAdminToken={getAdminToken} />
          )}

          {activeSection === "site" && (
            <SiteSection getAdminToken={getAdminToken} />
          )}

          {activeSection === "admins" && (
            <AdminsSection getAdminToken={getAdminToken} />
          )}

          {/* SHIPPING */}

          {activeSection === "shipping" && (
            <ShippingManagement />
          )}

          {/* ANALYTICS */}

          {activeSection === "analytics" && (
            <AnalyticsSection orders={orders} formatPrice={formatPrice} />
          )}

          {/* SETTINGS */}

          {activeSection === "settings" && (
            <ComingSoon
              title="Store Settings"
              description="Manage store information, WhatsApp number, contact details and general settings."
              icon={Settings}
            />
          )}
        </div>
      </main>

      {/* ORDER DETAILS MODAL */}

      {selectedOrder && (
        <div
          className="admin-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="admin-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-header">
              <h2>Order Details</h2>

              <button
                className="admin-close"
                onClick={() => setSelectedOrder(null)}
              >
                <X size={22} />
              </button>
            </div>

            <div className="admin-detail">
              <strong>Order ID</strong>
              {selectedOrder.id}
            </div>

            <div className="admin-detail">
              <strong>Customer</strong>
              {selectedOrder.customer?.fullName || "N/A"}
            </div>

            <div className="admin-detail">
              <strong>Phone</strong>
              {selectedOrder.customer?.phone || "N/A"}
            </div>

            <div className="admin-detail">
              <strong>Address</strong>
              {[
                selectedOrder.customer?.governorate,
                selectedOrder.customer?.city,
                selectedOrder.customer?.address,
              ]
                .filter(Boolean)
                .join(" - ") || "N/A"}
            </div>

            <div className="admin-detail">
              <strong>Products</strong>

              <ul className="admin-items">
                {(selectedOrder.items || []).map((item, index) => (
                  <li key={index}>
                    {item.nameAr || item.name || `Product ${item.id}`}
                    {item.sizeLabel ? ` — مقاس ${item.sizeLabel}` : ""}
                    {" — "}
                    Qty: {item.quantity}
                    {" — "}
                    {formatPrice(
                      Number(item.price || 0) *
                      Number(item.quantity || 1)
                    )}
                    {item.type === "custom-frame" && item.customImage && (
                      <span style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                        <img src={item.customImage} alt="صورة العميل"
                          style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, border: "2px solid #111" }} />
                        <a href={item.customImage} download={`custom-frame-${selectedOrder.id || index}.jpg`}
                          style={{ color: "#c9a24b", fontWeight: 700 }}>
                          نزّل صورة العميل للطباعة
                        </a>
                        <a href={item.customImage} target="_blank" rel="noreferrer"
                          style={{ color: "#c9a24b", fontWeight: 700 }}>
                          افتحها كاملة
                        </a>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="admin-detail">
              <strong>Subtotal</strong>
              {formatPrice(selectedOrder.subtotal)}
            </div>

            <div className="admin-detail">
              <strong>Coupon Discount</strong>
              {formatPrice(selectedOrder.couponDiscount)}
              {selectedOrder.couponCode
                ? ` (${selectedOrder.couponCode})`
                : ""}
            </div>

            <div className="admin-detail">
              <strong>Final Total</strong>
              {formatPrice(selectedOrder.total)}
            </div>

            <button className="admin-btn" style={{ margin: "10px 0" }} onClick={() => printInvoice(selectedOrder)}>
              طباعة فاتورة / ملصق شحن
            </button>

            {/* DEPOSIT */}

            <div className="admin-detail">
              <strong>Deposit & Remaining</strong>

              <div className="deposit-box">
                <div className="deposit-row">
                  <span>Required Deposit</span>
                  <strong>
                    {formatPrice(selectedOrder.depositAmount)}
                  </strong>
                </div>

                <div className="deposit-row">
                  <span>Remaining Amount</span>
                  <strong>
                    {formatPrice(selectedOrder.remainingAmount)}
                  </strong>
                </div>

                <div className="deposit-row">
                  <span>Deposit Status</span>

                  <strong
                    style={{
                      color:
                        selectedOrder.depositStatus === "paid"
                          ? "#4caf80"
                          : "#e6a23c",
                    }}
                  >
                    {selectedOrder.depositStatus === "paid"
                      ? "Confirmed"
                      : "Awaiting Confirmation"}
                  </strong>
                </div>

                <button
                  className={`deposit-action ${
                    selectedOrder.depositStatus === "paid"
                      ? "undo"
                      : ""
                  }`}
                  disabled={
                    updatingDepositId === selectedOrder.id
                  }
                  onClick={() =>
                    updateDepositStatus(
                      selectedOrder.id,
                      selectedOrder.depositStatus === "paid"
                        ? "awaiting_confirmation"
                        : "paid"
                    )
                  }
                >
                  {updatingDepositId === selectedOrder.id
                    ? "Updating..."
                    : selectedOrder.depositStatus === "paid"
                    ? "Undo Deposit Confirmation"
                    : "Confirm Deposit Received"}
                </button>
              </div>
            </div>

            <div className="admin-detail">
              <strong>Payment Method</strong>
              {selectedOrder.paymentMethod || "N/A"}
            </div>

            <div className="admin-detail">
              <strong>Order Status</strong>
              {statuses[selectedOrder.status]?.label || "Pending"}
            </div>

            <div className="admin-detail">
              <strong>Notes</strong>
              {selectedOrder.notes || "No notes"}
            </div>

            <div className="admin-detail">
              <strong>Order Date</strong>
              {formatDate(selectedOrder.createdAt)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ==========================================
// SHIPPING MANAGEMENT COMPONENT
// ==========================================

function ShippingManagement() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    governorate: "",
    cost: "",
    deliveryDays: "3",
    notes: "",
    active: true,
  });

  // GET ADMIN TOKEN

  const getToken = async () => {
    const user = auth.currentUser;

    if (!user) {
      throw new Error("Please login as admin.");
    }

    const tokenResult = await getIdTokenResult(user);

    if (tokenResult.claims.admin !== true) {
      throw new Error("You are not authorized.");
    }

    return getIdToken(user);
  };

  // FETCH SHIPPING ZONES

  const fetchZones = async () => {
    try {
      setLoading(true);
      setError("");

      const token = await getToken();

      const response = await fetch(SHIPPING_API, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load shipping zones."
        );
      }

      setZones(data.zones || []);
    } catch (err) {
      console.error("Fetch Shipping Error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  // RESET FORM

  const resetForm = () => {
    setForm({
      governorate: "",
      cost: "",
      deliveryDays: "3",
      notes: "",
      active: true,
    });

    setEditingId(null);
  };

  // HANDLE INPUTS

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  // ADD OR UPDATE SHIPPING ZONE

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const token = await getToken();

      const url = editingId
        ? `${SHIPPING_API}/${editingId}`
        : SHIPPING_API;

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          governorate: form.governorate,
          cost: Number(form.cost),
          deliveryDays: Number(form.deliveryDays),
          notes: form.notes,
          active: form.active,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to save shipping zone."
        );
      }

      setSuccess(
        editingId
          ? "Shipping zone updated successfully."
          : "Shipping zone added successfully."
      );

      resetForm();
      await fetchZones();
    } catch (err) {
      console.error("Save Shipping Error:", err);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // EDIT SHIPPING ZONE

  const handleEdit = (zone) => {
    setEditingId(zone.id);

    setForm({
      governorate: zone.governorate || "",
      cost: String(zone.cost ?? ""),
      deliveryDays: String(zone.deliveryDays ?? 3),
      notes: zone.notes || "",
      active: zone.active !== false,
    });

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // DELETE SHIPPING ZONE

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this shipping zone?"
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      const token = await getToken();

      const response = await fetch(
        `${SHIPPING_API}/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to delete shipping zone."
        );
      }

      setSuccess("Shipping zone deleted successfully.");

      if (editingId === id) {
        resetForm();
      }

      await fetchZones();
    } catch (err) {
      console.error("Delete Shipping Error:", err);
      setError(err.message);
    }
  };

  // TOGGLE ACTIVE STATUS

  const toggleActive = async (zone) => {
    try {
      setError("");
      setSuccess("");

      const token = await getToken();

      const response = await fetch(
        `${SHIPPING_API}/${zone.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            active: !zone.active,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to update shipping status."
        );
      }

      setSuccess("Shipping status updated successfully.");

      await fetchZones();
    } catch (err) {
      console.error("Toggle Shipping Error:", err);
      setError(err.message);
    }
  };

  return (
    <section>
      <style>{`
        .shipping-form-card {
          background: #242424;
          border: 1px solid #383838;
          border-radius: 11px;
          padding: 25px;
          margin-bottom: 25px;
        }

        .shipping-form-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 17px;
        }

        .shipping-field {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .shipping-field label {
          font-size: 12px;
          color: #bbb;
        }

        .shipping-field input,
        .shipping-field textarea {
          width: 100%;
          background: #1c1c1c;
          border: 1px solid #444;
          border-radius: 7px;
          padding: 12px;
          color: white;
          outline: none;
          font-size: 13px;
        }

        .shipping-field input:focus,
        .shipping-field textarea:focus {
          border-color: #a65d6d;
        }

        .shipping-checkbox {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #ddd;
          font-size: 13px;
          margin-top: 18px;
        }

        .shipping-actions {
          display: flex;
          gap: 10px;
          margin-top: 20px;
          flex-wrap: wrap;
        }

        .shipping-primary {
          border: none;
          border-radius: 7px;
          padding: 12px 20px;
          background: #642b37;
          color: white;
          cursor: pointer;
          font-size: 13px;
        }

        .shipping-secondary {
          border: 1px solid #555;
          border-radius: 7px;
          padding: 12px 20px;
          background: #303030;
          color: white;
          cursor: pointer;
          font-size: 13px;
        }

        .shipping-alert {
          padding: 13px;
          border-radius: 7px;
          margin-bottom: 17px;
          font-size: 13px;
        }

        .shipping-alert.error {
          background: rgba(220,50,50,.12);
          border: 1px solid rgba(220,50,50,.3);
          color: #ff8585;
        }

        .shipping-alert.success {
          background: rgba(60,180,110,.12);
          border: 1px solid rgba(60,180,110,.3);
          color: #78d69c;
        }

        .shipping-zone-status {
          display: inline-block;
          padding: 6px 10px;
          border-radius: 20px;
          font-size: 11px;
        }

        .shipping-zone-status.active {
          background: rgba(76,175,128,.15);
          color: #6ed49b;
        }

        .shipping-zone-status.inactive {
          background: rgba(220,90,90,.15);
          color: #ff8585;
        }

        .shipping-action-buttons {
          display: flex;
          gap: 7px;
        }

        .shipping-action-buttons button {
          border: none;
          padding: 8px 10px;
          border-radius: 6px;
          cursor: pointer;
          color: white;
          font-size: 11px;
        }

        .shipping-edit {
          background: #315b83;
        }

        .shipping-delete {
          background: #642b37;
        }

        .shipping-toggle {
          background: #286b4d;
        }

        @media(max-width:650px) {
          .shipping-form-grid {
            grid-template-columns: 1fr;
          }

          .shipping-form-card {
            padding: 17px;
          }
        }
      `}</style>

      <div className="admin-heading">
        <h1>Shipping Management</h1>
        <p>
          Manage governorate shipping prices and delivery times.
        </p>
      </div>

      {error && (
        <div className="shipping-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="shipping-alert success">
          {success}
        </div>
      )}

      {/* ADD / EDIT FORM */}

      <div className="shipping-form-card">
        <div className="admin-section-header" style={{ padding: "0 0 20px" }}>
          <h2>
            {editingId ? "Edit Shipping Zone" : "Add Shipping Zone"}
          </h2>

          <MapPin size={22} color="#c17b88" />
        </div>

        <form onSubmit={handleSubmit}>
          <div className="shipping-form-grid">
            <div className="shipping-field">
              <label>Governorate Name</label>

              <input
                type="text"
                name="governorate"
                placeholder="Example: Cairo"
                value={form.governorate}
                onChange={handleChange}
                required
              />
            </div>

            <div className="shipping-field">
              <label>Shipping Cost (EGP)</label>

              <input
                type="number"
                name="cost"
                placeholder="Example: 60"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={handleChange}
                required
              />
            </div>

            <div className="shipping-field">
              <label>Delivery Time (Days)</label>

              <input
                type="number"
                name="deliveryDays"
                min="1"
                step="1"
                value={form.deliveryDays}
                onChange={handleChange}
                required
              />
            </div>

            <div className="shipping-field">
              <label>Notes (Optional)</label>

              <input
                type="text"
                name="notes"
                placeholder="Additional shipping information"
                value={form.notes}
                onChange={handleChange}
              />
            </div>
          </div>

          <label className="shipping-checkbox">
            <input
              type="checkbox"
              name="active"
              checked={form.active}
              onChange={handleChange}
            />

            Enable shipping for this governorate
          </label>

          <div className="shipping-actions">
            <button
              type="submit"
              className="shipping-primary"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingId
                ? "Update Shipping Zone"
                : "Add Shipping Zone"}
            </button>

            {editingId && (
              <button
                type="button"
                className="shipping-secondary"
                onClick={resetForm}
              >
                Cancel Editing
              </button>
            )}
          </div>
        </form>
      </div>

      {/* SHIPPING ZONES TABLE */}

      <section className="admin-orders-section">
        <div className="admin-section-header">
          <div>
            <h2>Shipping Zones</h2>

            <p style={{ color: "#999", fontSize: 12 }}>
              {zones.length} Shipping Zones
            </p>
          </div>

          <button
            className="admin-btn"
            onClick={fetchZones}
            disabled={loading}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="admin-loading">
            <RefreshCw size={25} />
            <p>Loading shipping zones...</p>
          </div>
        ) : zones.length === 0 ? (
          <div className="admin-empty">
            <Truck size={35} />
            <p>No shipping zones found.</p>
            <p>Add your first governorate using the form above.</p>
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Governorate</th>
                  <th>Shipping Cost</th>
                  <th>Delivery Time</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {zones.map((zone) => (
                  <tr key={zone.id}>
                    <td style={{ fontWeight: "bold" }}>
                      {zone.governorate}
                    </td>

                    <td>
                      {Number(zone.cost || 0).toLocaleString("en-EG")} EGP
                    </td>

                    <td>
                      {zone.deliveryDays} Days
                    </td>

                    <td>
                      <span
                        className={`shipping-zone-status ${
                          zone.active ? "active" : "inactive"
                        }`}
                      >
                        {zone.active ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td>
                      {zone.notes || "—"}
                    </td>

                    <td>
                      <div className="shipping-action-buttons">
                        <button
                          className="shipping-edit"
                          onClick={() => handleEdit(zone)}
                        >
                          Edit
                        </button>

                        <button
                          className="shipping-toggle"
                          onClick={() => toggleActive(zone)}
                        >
                          {zone.active ? "Disable" : "Enable"}
                        </button>

                        <button
                          className="shipping-delete"
                          onClick={() => handleDelete(zone.id)}
                        >
                          Delete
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
    </section>
  );
}


// ==========================================
// ORDERS TABLE COMPONENT
// ==========================================


function printInvoice(order) {
  const items = (order.items || []).map((item, i) =>
    `<tr><td>${i + 1}</td><td>${item.nameAr || item.name || item.productCode}${item.sizeLabel ? ` — مقاس ${item.sizeLabel}` : ""}</td><td>${item.productCode}</td><td>${item.quantity}</td><td>${item.price} ج.م</td><td>${item.total} ج.م</td></tr>`).join("");
  const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>فاتورة ${order.id}</title>
  <style>body{font-family:Arial,sans-serif;padding:28px;color:#111}h1{margin:0}.muted{color:#555}table{width:100%;border-collapse:collapse;margin:18px 0}td,th{border:1px solid #ccc;padding:9px;text-align:right}.total{font-size:20px;font-weight:bold}.label{border:2px dashed #111;padding:16px;margin-top:28px}</style></head>
  <body><h1>NOVELLE</h1><p class="muted">فاتورة طلب رقم ${order.id}</p>
  <p><strong>العميل:</strong> ${order.customer?.fullName || ""}<br><strong>التليفون:</strong> ${order.customer?.phone || ""}<br>
  <strong>العنوان:</strong> ${order.customer?.governorate || ""} — ${order.customer?.city || ""} — ${order.customer?.address || ""}</p>
  <table><thead><tr><th>#</th><th>المنتج</th><th>الكود</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${items}</tbody></table>
  <p>المجموع: ${order.subtotal || 0} ج.م — خصم الكوبون: ${order.couponDiscount || 0} ج.م — الشحن: ${order.shippingCost || 0} ج.م</p>
  <p class="total">الإجمالي النهائي: ${order.total || 0} ج.م</p>
  <p>العربون: ${order.depositAmount || 0} ج.م — المتبقي عند الاستلام: ${order.remainingAmount || 0} ج.م</p>
  <div class="label"><strong>ملصق شحن</strong><br>${order.customer?.fullName || ""} — ${order.customer?.phone || ""}<br>${order.customer?.governorate || ""} — ${order.customer?.city || ""} — ${order.customer?.address || ""}<br>المطلوب تحصيله: ${order.remainingAmount || order.total || 0} ج.م</div>
  <script>window.onload=()=>window.print()</script></body></html>`;
  const win = window.open("", "_blank");
  if (win) { win.document.write(html); win.document.close(); }
}

function OrdersTable({
  orders,
  loading,
  formatPrice,
  formatDate,
  updateOrderStatus,
  deleteOrder,
  updatingId,
  setSelectedOrder,
  title,
}) {
  return (
    <section className="admin-orders-section">
      <div className="admin-section-header">
        <h2>{title}</h2>

        <span style={{ color: "#aaa", fontSize: 12 }}>
          {orders.length} Orders
        </span>
      </div>

      {loading ? (
        <div className="admin-loading">
          <RefreshCw size={25} />
          <p>Loading orders...</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="admin-empty">
          <ShoppingBag size={35} />
          <p>No orders found.</p>
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Phone</th>
                <th>Total</th>
                <th>Date</th>
                <th>Status</th>
                <th>Update Status</th>
                <th>Details</th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => {
                const currentStatus =
                  statuses[order.status] || statuses.pending;

                return (
                  <tr key={order.id}>
                    <td className="order-id">
                      #{order.id.slice(0, 8)}
                    </td>

                    <td>
                      {order.customer?.fullName || "N/A"}
                    </td>

                    <td>
                      {order.customer?.phone || "N/A"}
                    </td>

                    <td>
                      {formatPrice(order.total)}
                    </td>

                    <td>
                      {formatDate(order.createdAt)}
                    </td>

                    <td>
                      <span
                        className="status-badge"
                        style={{ color: currentStatus.color }}
                      >
                        {currentStatus.label}
                      </span>
                    </td>

                    <td>
                      <select
                        className="status-select"
                        value={order.status || "pending"}
                        disabled={updatingId === order.id}
                        onChange={(e) =>
                          updateOrderStatus(order.id, e.target.value)
                        }
                      >
                        {Object.entries(statuses).map(
                          ([value, config]) => (
                            <option key={value} value={value}>
                              {config.label}
                            </option>
                          )
                        )}
                      </select>
                    </td>

                    <td>
                      <button
                        className="view-order-btn"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <Eye size={15} />
                      </button>{" "}
                      <button
                        className="view-order-btn"
                        title="واتساب العميل"
                        style={{ color: "#4caf80" }}
                        onClick={() => {
                          const phone = String(order.customer?.phone || "").replace(/\D/g, "");
                          const intl = phone.startsWith("20") ? phone : `20${phone.replace(/^0/, "")}`;
                          const statusLabel = currentStatus.label;
                          const msg = `أهلًا ${order.customer?.fullName || ""}، معاك Novelle بخصوص طلبك رقم ${String(order.id).slice(0, 8)}، حالة الطلب دلوقتي: ${statusLabel}. الإجمالي ${order.total || ""} جنيه.`;
                          window.open(`https://wa.me/${intl}?text=${encodeURIComponent(msg)}`, "_blank");
                        }}
                      >
                        واتساب
                      </button>{" "}
                      <button
                        className="view-order-btn"
                        title="حذف الطلب نهائيًا"
                        style={{ color: "#e45b5b" }}
                        disabled={updatingId === order.id}
                        onClick={() => deleteOrder(order.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}



// ==========================================
// ANALYTICS (إحصائيات من الطلبات الحالية)
// ==========================================

function AnalyticsSection({ orders, formatPrice }) {
  const valid = orders.filter((o) => o.status !== "cancelled");
  const orderDate = (o) => o.createdAt?._seconds ? new Date(o.createdAt._seconds * 1000) : new Date(o.createdAt || 0);
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const periods = [
    { label: "النهاردة", from: startOfDay },
    { label: "آخر 7 أيام", from: new Date(now - 7 * 86400000) },
    { label: "آخر 30 يوم", from: new Date(now - 30 * 86400000) },
    { label: "كل الوقت", from: new Date(0) },
  ].map((period) => {
    const list = valid.filter((o) => orderDate(o) >= period.from);
    return { ...period, count: list.length, revenue: list.reduce((t, o) => t + Number(o.total || 0), 0) };
  });

  const productCounts = new Map();
  const govCounts = new Map();
  valid.forEach((o) => {
    (o.items || []).forEach((item) => {
      const key = item.nameAr || item.name || item.productCode || "منتج";
      productCounts.set(key, (productCounts.get(key) || 0) + Number(item.quantity || 1));
    });
    const gov = o.customer?.governorate || "غير معروف";
    govCounts.set(gov, (govCounts.get(gov) || 0) + 1);
  });
  const topProducts = [...productCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const topGovs = [...govCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const avgOrder = valid.length ? valid.reduce((t, o) => t + Number(o.total || 0), 0) / valid.length : 0;

  const card = { background: "#191919", border: "1px solid #383838", borderRadius: 12, padding: 16 };
  return (
    <div dir="rtl" style={{ textAlign: "right" }}>
      <div className="admin-heading"><h1>إحصائيات المتجر</h1><p>من الطلبات المسجلة، من غير الملغية.</p></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12 }}>
        {periods.map((period) => (
          <div key={period.label} style={card}>
            <div style={{ color: "#aaa" }}>{period.label}</div>
            <div style={{ fontSize: 24, fontWeight: 700 }}>{formatPrice(period.revenue)}</div>
            <div style={{ color: "#aaa" }}>{period.count} طلب</div>
          </div>
        ))}
        <div style={card}>
          <div style={{ color: "#aaa" }}>متوسط قيمة الطلب</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{formatPrice(Math.round(avgOrder))}</div>
          <div style={{ color: "#aaa" }}>{valid.length} طلب صالح</div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginTop: 12 }}>
        <div style={card}>
          <h3 style={{ marginTop: 0 }}>أكتر منتجات اتباعت</h3>
          {topProducts.length ? topProducts.map(([name, qty]) => (
            <div key={name} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #2c2c2c" }}><span>{name}</span><strong>{qty}</strong></div>
          )) : <p style={{ color: "#aaa" }}>لسه مفيش مبيعات.</p>}
        </div>
        <div style={card}>
          <h3 style={{ marginTop: 0 }}>أكتر محافظات بتطلب</h3>
          {topGovs.length ? topGovs.map(([name, qty]) => (
            <div key={name} style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid #2c2c2c" }}><span>{name}</span><strong>{qty} طلب</strong></div>
          )) : <p style={{ color: "#aaa" }}>لسه مفيش طلبات.</p>}
        </div>
      </div>
    </div>
  );
}

// ==========================================
// CUSTOMERS TABLE COMPONENT
// ==========================================

function CustomersTable({ orders, formatPrice, formatDate }) {
  const [search, setSearch] = useState("");

  const customersMap = new Map();

  orders.forEach((order) => {
    const customer = order.customer || {};

    const phone = String(customer.phone || "").trim();
    const name = customer.fullName || "Unknown Customer";

    const key = phone || name.toLowerCase();

    if (!customersMap.has(key)) {
      customersMap.set(key, {
        name,
        phone,
        orders: [],
        totalSpent: 0,
        lastOrder: order.createdAt,
      });
    }

    const existing = customersMap.get(key);

    existing.orders.push(order);

    if (order.status !== "cancelled") {
      existing.totalSpent += Number(order.total || 0);
    }

    const currentDate = order.createdAt?._seconds
      ? order.createdAt._seconds * 1000
      : new Date(order.createdAt || 0).getTime();

    const previousDate = existing.lastOrder?._seconds
      ? existing.lastOrder._seconds * 1000
      : new Date(existing.lastOrder || 0).getTime();

    if (currentDate > previousDate) {
      existing.lastOrder = order.createdAt;
    }
  });

  const customers = Array.from(customersMap.values());

  const filteredCustomers = customers.filter((customer) => {
    const query = search.toLowerCase();

    return (
      customer.name.toLowerCase().includes(query) ||
      customer.phone.includes(query)
    );
  });

  const openWhatsApp = (phone) => {
    if (!phone) return;

    let number = phone.replace(/\D/g, "");

    if (number.startsWith("01")) {
      number = "2" + number;
    } else if (number.startsWith("1")) {
      number = "20" + number;
    }

    window.open(
      `https://wa.me/${number}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <section className="admin-orders-section">
      <div className="admin-section-header">
        <div>
          <h2>All Customers</h2>

          <p style={{ color: "#999", fontSize: 12 }}>
            {customers.length} Registered Customers
          </p>
        </div>

        <Users size={22} color="#c17b88" />
      </div>

      <div style={{ padding: 20 }}>
        <input
          type="text"
          placeholder="Search by customer name or phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: "100%",
            maxWidth: 400,
            padding: 13,
            borderRadius: 8,
            border: "1px solid #444",
            background: "#1e1e1e",
            color: "white",
            outline: "none",
          }}
        />
      </div>

      <div className="admin-table-wrapper">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Phone</th>
              <th>Total Orders</th>
              <th>Total Spent</th>
              <th>Last Order</th>
              <th>Contact</th>
            </tr>
          </thead>

          <tbody>
            {filteredCustomers.length === 0 ? (
              <tr>
                <td
                  colSpan="6"
                  style={{
                    textAlign: "center",
                    padding: 35,
                  }}
                >
                  No customers found.
                </td>
              </tr>
            ) : (
              filteredCustomers.map((customer, index) => (
                <tr key={index}>
                  <td style={{ fontWeight: "bold" }}>
                    {customer.name}
                  </td>

                  <td>
                    {customer.phone || "N/A"}
                  </td>

                  <td>
                    {customer.orders.length}
                  </td>

                  <td>
                    {formatPrice(customer.totalSpent)}
                  </td>

                  <td>
                    {formatDate(customer.lastOrder)}
                  </td>

                  <td>
                    <button
                      className="view-order-btn"
                      disabled={!customer.phone}
                      onClick={() => openWhatsApp(customer.phone)}
                      title="Contact Customer"
                    >
                      WhatsApp
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}