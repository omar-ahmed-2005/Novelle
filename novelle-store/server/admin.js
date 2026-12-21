const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");

const router = express.Router();

// GET ALL ORDERS
router.get("/orders", verifyAdmin, async (req, res) => {
  try {
    const snapshot = await db
      .collection("orders")
      .orderBy("createdAt", "desc")
      .get();

    const orders = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get Orders Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve orders",
    });
  }
});

// UPDATE ORDER STATUS
router.patch("/orders/:id/status", verifyAdmin, async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "pending",
      "confirmed",
      "shipped",
      "delivered",
      "cancelled",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    const orderRef = db.collection("orders").doc(req.params.id);
    const order = await orderRef.get();

    if (!order.exists) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    await orderRef.update({
      status,
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Order status updated successfully",
    });
  } catch (error) {
    console.error("Update Order Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update order status",
    });
  }
});

// UPDATE DEPOSIT STATUS
router.patch("/orders/:id/deposit", verifyAdmin, async (req, res) => {
  try {
    const { depositStatus } = req.body;

    const allowedDepositStatuses = [
      "awaiting_confirmation",
      "paid",
    ];

    if (!allowedDepositStatuses.includes(depositStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid deposit status",
      });
    }

    const orderRef = db.collection("orders").doc(req.params.id);
    const order = await orderRef.get();

    if (!order.exists) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    await orderRef.update({
      depositStatus,
      depositConfirmedAt:
        depositStatus === "paid" ? new Date() : null,
      updatedAt: new Date(),
    });

    return res.status(200).json({
      success: true,
      message: "Deposit status updated successfully",
    });
  } catch (error) {
    console.error("Update Deposit Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update deposit status",
    });
  }
});

module.exports = router;