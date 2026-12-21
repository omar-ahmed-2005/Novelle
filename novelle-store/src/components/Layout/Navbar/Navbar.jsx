import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

import {
  Search,
  ShoppingBag,
  Menu,
  X,
  Sun,
  Moon,
  Globe,
  UserRound
} from "lucide-react";

import { useLanguage } from "../../../context/LanguageContext";
import { useCart } from "../../../context/CartContext";

import "./Navbar.css";

function Navbar() {
  const [theme, setTheme] = useState(
    localStorage.getItem("novelle-theme") || "dark"
  );

  const [menuOpen, setMenuOpen] = useState(false);

  const { language, toggleLanguage, t } = useLanguage();

  const { cartCount } = useCart();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("novelle-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  return (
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

          <Link to="/shop" onClick={() => setMenuOpen(false)}>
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

          <button className="navbar-icon" aria-label="Account">
            <UserRound />
          </button>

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
  );
}

export default Navbar;