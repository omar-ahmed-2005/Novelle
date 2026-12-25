import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  UserRound,
  MoreVertical,
  Package,
  Settings,
  LogOut,
  LogIn,
  UserPlus,
  Heart
} from "lucide-react";

import { useLanguage } from "../../../context/LanguageContext";
import { useCart } from "../../../context/CartContext";
import { useAuth } from "../../../context/auth-context";

import "./Navbar.css";
import { useSite } from "../../../hooks/useSite";
import { API_BASE } from "../../../config/api";

function Navbar() {
  const site = useSite();
  const [theme, setTheme] = useState(
    localStorage.getItem("novelle-theme") || "dark"
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);

  useEffect(() => {
    if (!searchOpen || searchText.trim().length < 2) { setSearchResults([]); return; }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/products`);
        const data = await res.json();
        const q = searchText.trim().toLowerCase();
        const matches = (data.products || []).filter((p) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.nameAr || "").includes(searchText.trim()) ||
          (p.productCode || "").toLowerCase().includes(q)).slice(0, 6);
        if (!cancelled) setSearchResults(matches);
      } catch { if (!cancelled) setSearchResults([]); }
    })();
    return () => { cancelled = true; };
  }, [searchOpen, searchText]);
  const navigate = useNavigate();
  const { user, profile, logout } = useAuth();

  const { language, toggleLanguage, t } = useLanguage();
  const isArabic = language === "AR";

  const { cartCount } = useCart();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("novelle-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
    <>
    {site?.announcementEnabled && (site.announcementAr || site.announcementEn) && (
      <div style={{ background: "#8b2635", color: "#fff", textAlign: "center", padding: "9px 14px", fontWeight: 700, fontSize: 14 }}>
        {isArabic ? site.announcementAr : site.announcementEn || site.announcementAr}
      </div>
    )}
    <header className="navbar">
      <div className="navbar-container">

        {/* LOGO */}
        <Link
          to="/"
          className="navbar-logo"
          onClick={() => setMenuOpen(false)}
        >
          <img src="/images/Novelle_remove.png" alt="NOVELLE" />
        </Link>

        {/* NAVIGATION LINKS */}
        <nav className={`navbar-links ${menuOpen ? "active" : ""}`}>

          <Link to="/" onClick={() => setMenuOpen(false)}>
            {t("home")}
          </Link>

          <Link to="/shop" onClick={() => setMenuOpen(false)}>
            {t("shop")}
          </Link>

          <Link to="/collections" onClick={() => setMenuOpen(false)}>
            {t("collections")}
          </Link>

          <Link to="/custom-frame" onClick={() => setMenuOpen(false)}>
            برواز بصورتك
          </Link>

          <Link to="/about" onClick={() => setMenuOpen(false)}>
            {t("about")}
          </Link>

          <Link to="/contact" onClick={() => setMenuOpen(false)}>
            {t("contact")}
          </Link>

        </nav>

        {/* ACTIONS */}
        <div className="navbar-actions">

          <div style={{ position: "relative" }}>
            <button className="navbar-icon" aria-label="Search" onClick={() => setSearchOpen((v) => !v)}>
              <Search />
            </button>
            {searchOpen && (
              <div style={{ position: "absolute", top: "120%", insetInlineEnd: 0, width: 320, maxWidth: "86vw", background: "#1d1d1f", border: "1px solid #444", borderRadius: 14, overflow: "hidden", zIndex: 100, boxShadow: "0 16px 40px rgba(0,0,0,.4)" }}>
                <input
                  autoFocus
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && searchText.trim()) {
                      setSearchOpen(false);
                      navigate(`/shop?q=${encodeURIComponent(searchText.trim())}`);
                    }
                  }}
                  placeholder={isArabic ? "ابحث عن منتج..." : "Search products..."}
                  style={{ width: "100%", padding: "13px 14px", border: "none", borderBottom: "1px solid #333", background: "transparent", color: "#f7f5f2", fontFamily: "inherit", boxSizing: "border-box" }}
                />
                {searchResults.map((p) => (
                  <button key={p.productCode} type="button"
                    onClick={() => { setSearchOpen(false); setSearchText(""); navigate(`/products/${p.productCode}`); }}
                    style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", textAlign: "start", background: "transparent", border: "none", borderBottom: "1px solid #2c2c2c", color: "#f7f5f2", padding: "9px 12px", cursor: "pointer", fontFamily: "inherit" }}>
                    {p.image && <img src={p.image} alt="" style={{ width: 40, height: 40, objectFit: "cover", borderRadius: 8 }} />}
                    <span>
                      <strong style={{ display: "block" }}>{isArabic ? p.nameAr || p.name : p.name}</strong>
                      <small style={{ color: "#aaa" }}>{p.productCode} — {Number(p.price || 0).toLocaleString("en-EG")} {isArabic ? "ج.م" : "EGP"}</small>
                    </span>
                  </button>
                ))}
                {searchText.trim().length >= 2 && searchResults.length === 0 && (
                  <p style={{ color: "#aaa", padding: "10px 14px", margin: 0 }}>{isArabic ? "مفيش منتجات بالاسم ده." : "No products found."}</p>
                )}
              </div>
            )}
          </div>

          {/* الحساب: تلات نقط على الشمال فيها البروفايل والطلبات والإعدادات */}
          <div className="navbar-account">
            <button
              className="navbar-icon"
              aria-label={isArabic ? "حسابي" : "My account"}
              onClick={() => setAccountOpen((v) => !v)}
            >
              {profile?.photo ? (
                <img className="navbar-avatar" src={profile.photo} alt="" />
              ) : (
                <UserRound />
              )}
              <MoreVertical size={15} />
            </button>
            {accountOpen && (
              <div className="account-dropdown">
                {user ? (
                  <>
                    <div className="account-dropdown-head">
                      <strong>{profile?.name || user.displayName || (isArabic ? "حسابي" : "My account")}</strong>
                      <small dir="ltr">{user.email}</small>
                    </div>
                    <Link to="/profile?tab=info" onClick={() => setAccountOpen(false)}>
                      <UserRound size={16} /> {isArabic ? "البروفايل" : "Profile"}
                    </Link>
                    <Link to="/profile?tab=orders" onClick={() => setAccountOpen(false)}>
                      <Package size={16} /> {isArabic ? "طلباتي وتتبعها" : "My orders"}
                    </Link>
                    <Link to="/profile?tab=settings" onClick={() => setAccountOpen(false)}>
                      <Settings size={16} /> {isArabic ? "الإعدادات" : "Settings"}
                    </Link>
                    <button
                      onClick={async () => {
                        setAccountOpen(false);
                        await logout();
                        navigate("/");
                      }}
                    >
                      <LogOut size={16} /> {isArabic ? "تسجيل خروج" : "Log out"}
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setAccountOpen(false)}>
                      <LogIn size={16} /> {isArabic ? "سجل دخول" : "Log in"}
                    </Link>
                    <Link to="/register" onClick={() => setAccountOpen(false)}>
                      <UserPlus size={16} /> {isArabic ? "اعمل حساب" : "Create account"}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          <Link to="/favorites" className="navbar-icon" aria-label="Favorites" onClick={() => setMenuOpen(false)}>
            <Heart />
          </Link>

          {/* SHOPPING CART */}
          <Link
            to="/cart"
            className="navbar-icon cart-icon"
            aria-label={`Shopping cart: ${cartCount} items`}
            onClick={() => setMenuOpen(false)}
          >
            <ShoppingBag />

            <span className="cart-count">
              {cartCount}
            </span>
          </Link>

          {/* THEME */}
          <button
            className="navbar-icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "light" ? <Moon /> : <Sun />}
          </button>

          {/* LANGUAGE */}
          <button
            className="navbar-language"
            onClick={toggleLanguage}
            aria-label="Change language"
          >
            <Globe size={17} />
            {language === "EN" ? "AR" : "EN"}
          </button>

          {/* MOBILE MENU */}
          <button
            className="navbar-menu"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X /> : <Menu />}
          </button>

        </div>
      </div>
    </header>
    </>
  );
}

export default Navbar;