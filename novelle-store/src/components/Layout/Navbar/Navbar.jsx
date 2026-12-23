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

function Navbar() {
  const site = useSite();
  const [theme, setTheme] = useState(
    localStorage.getItem("novelle-theme") || "dark"
  );

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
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

          <Link to="/about" onClick={() => setMenuOpen(false)}>
            {t("about")}
          </Link>

          <Link to="/contact" onClick={() => setMenuOpen(false)}>
            {t("contact")}
          </Link>

        </nav>

        {/* ACTIONS */}
        <div className="navbar-actions">

          <button className="navbar-icon" aria-label="Search">
            <Search />
          </button>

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