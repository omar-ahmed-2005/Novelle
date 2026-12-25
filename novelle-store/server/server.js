const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { db } = require("./firebaseAdmin");

const ordersRouter = require("./orders");
const adminRouter = require("./admin");
const productRouter = require("./productRoutes");
const couponRouter = require("./couponRoutes");
const shippingRouter = require("./shippingRoutes");
const accountRouter = require("./accountRoutes");
const newsletterRouter = require("./newsletterRoutes");
const collectionRouter = require("./collectionRoutes");
const categoryRouter = require("./categoryRoutes");
const bannerRouter = require("./bannerRoutes");
const reviewRouter = require("./reviewRoutes");
const siteRouter = require("./siteRoutes");
const authRouter = require("./authRoutes");

const app = express();

// Render بيشتغل ورا proxy، فده بيخلي req.ip هو IP العميل الحقيقي
// (مهم للـ rate limiting على إنشاء الطلبات)
app.set("trust proxy", 1);

// =========================
// CORS
// =========================

// CLIENT_URL ممكن يكون أكتر من دومين مفصولين بفواصل، مثال:
// CLIENT_URL=https://novelle.vercel.app,https://novelle-git-main.vercel.app
const allowedOrigins = (
  process.env.CLIENT_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (!process.env.CLIENT_URL && process.env.NODE_ENV === "production") {
  console.warn(
    "WARNING: CLIENT_URL is not set. CORS only allows http://localhost:5173, " +
      "so the deployed frontend will be blocked. Set CLIENT_URL to your Vercel domain."
  );
}

app.use(
  cors({
    origin(origin, callback) {
      // طلبات من غير Origin (curl / health checks) مسموحة
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);

// =========================
// MIDDLEWARE
// =========================

app.use(express.json({ limit: "5mb" }));

// =========================
// HOME ROUTE
// =========================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "NOVELLE API is running!",
  });
});

// =========================
// TEST FIREBASE
// =========================

app.get("/test-firebase", async (req, res) => {
  try {
    await db.collection("_connection_test").limit(1).get();

    res.json({
      success: true,
      message: "Firebase connected successfully!",
    });
  } catch (error) {
    console.error("Firebase connection error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// =========================
// API ROUTES
// =========================

app.use("/api/orders", ordersRouter);

app.use("/api/admin", adminRouter);

app.use("/api/products", productRouter);

app.use("/api/coupons", couponRouter);

// =========================
// SHIPPING ROUTES
// =========================

app.use("/api/shipping", shippingRouter);

app.use("/api/admin/shipping", shippingRouter);

app.use("/api/account", accountRouter);

app.use("/api/newsletter", newsletterRouter);

app.use("/api/collections", collectionRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/banner", bannerRouter);
app.use("/api/reviews", reviewRouter);
app.use("/api/site", siteRouter);
app.use("/api/auth", authRouter);

// =========================
// START SERVER
// =========================

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NOVELLE Server running on port ${PORT}`);
});