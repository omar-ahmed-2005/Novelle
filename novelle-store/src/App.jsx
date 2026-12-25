import { useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";

import { CartProvider } from "./context/CartContext";
import { AuthProvider } from "./context/AuthContext";

import Layout from "./components/Layout/Layout";

import Home from "./pages/Home/Home";
import About from "./pages/About/About";
import Shop from "./pages/Shop/Shop";
import ProductDetails from "./pages/ProductDetails/ProductDetails";
import Cart from "./pages/Cart/Cart";
import Favorites from "./pages/Favorites/Favorites";
import Checkout from "./pages/Checkout/Checkout";
import NotFound from "./pages/NotFound/NotFound";
import { Login, Register } from "./pages/Auth/Auth";
import Profile from "./pages/Profile/Profile";
import Collections from "./pages/Collections/Collections";
import CustomFrame from "./pages/CustomFrame/CustomFrame";
import {
  Contact,
  Shipping,
  Returns,
  Faq,
  TrackOrder,
} from "./pages/Info/InfoPages";
import ProtectedAdminRoute from "./components/Admin/ProtectedAdminRoute";

import AdminLogin from "./pages/Admin/AdminLogin";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AdminProducts from "./pages/Admin/AdminProducts";
import AdminCoupons from "./pages/Admin/AdminCoupons";

// SCROLL TO TOP
function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [pathname]);

  return null;
}

function App() {
  return (
    <AuthProvider>
    <CartProvider>
      <BrowserRouter>
        <ScrollToTop />

        <Routes>
          {/* STORE ROUTES */}
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/shop" element={<Shop />} />
            {/* صفحات التصنيفات المتداخلة: /shop/frames/religious/quran */}
            <Route path="/shop/*" element={<Shop />} />
            <Route path="/products" element={<Shop />} />

            <Route
              path="/products/:id"
              element={<ProductDetails />}
            />

            <Route path="/collections" element={<Collections />} />
            <Route path="/custom-frame" element={<CustomFrame />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/profile" element={<Profile />} />

            <Route path="/cart" element={<Cart />} />
            <Route path="/favorites" element={<Favorites />} />
            <Route path="/checkout" element={<Checkout />} />

            {/* صفحات المعلومات */}
            <Route path="/contact" element={<Contact />} />
            <Route path="/shipping" element={<Shipping />} />
            <Route path="/returns" element={<Returns />} />
            <Route path="/faq" element={<Faq />} />
            <Route path="/track-order" element={<TrackOrder />} />

            {/* أي لينك مش موجود بدل صفحة بيضاء */}
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* ADMIN ROUTES */}
          <Route
            path="/admin/login"
            element={<AdminLogin />}
          />

          {/* صفحات الأدمن محمية: الأدمن المسجل ما يتطردش عند الـ Refresh */}
          <Route element={<ProtectedAdminRoute />}>
            <Route
              path="/admin/dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/products"
              element={<AdminProducts />}
            />

            <Route
              path="/admin/coupons"
              element={<AdminCoupons />}
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </CartProvider>
    </AuthProvider>
  );
}

export default App;