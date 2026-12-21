const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { db } = require("./firebaseAdmin");

const ordersRouter = require("./orders");
const adminRouter = require("./admin");
const productRouter = require("./productRoutes");
const couponRouter = require("./couponRoutes");
const shippingRouter = require("./shippingRoutes");

const app = express();

// =========================
// CORS
// =========================

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);

// =========================
// MIDDLEWARE
// =========================

app.use(express.json({ limit: "1mb" }));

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

// =========================
// START SERVER
// =========================

const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NOVELLE Server running on port ${PORT}`);
});