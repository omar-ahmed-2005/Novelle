const express = require("express");
const { db } = require("./firebaseAdmin");
const verifyAdmin = require("./middleware/adminAuth");
const { mergeShippingZones } = require("./governorates");

const router = express.Router();

const shippingCollection = db.collection("shippingZones");

// CHECK IF REQUEST IS FROM ADMIN ROUTE
const isAdminRoute = (req) =>
  req.baseUrl.includes("/api/admin/shipping");

// GET SHIPPING ZONES
router.get("/", async (req, res) => {
  try {
    const adminRoute = isAdminRoute(req);

    // ADMIN MUST BE AUTHENTICATED
    if (adminRoute) {
      await new Promise((resolve, reject) => {
        verifyAdmin(req, res, (error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      if (res.headersSent) return;
    }

    const snapshot = await shippingCollection.get();

    const storedZones = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // كل محافظات مصر موجودة بالأسعار الافتراضية، واللي الأدمن عدّله يكسب
    let zones = mergeShippingZones(storedZones);

    // PUBLIC CHECKOUT: ACTIVE ZONES ONLY
    if (!adminRoute) {
      zones = zones.filter((zone) => zone.active === true);
    }

    zones.sort((a, b) =>
      (a.governorate || "").localeCompare(b.governorate || "")
    );

    return res.status(200).json({
      success: true,
      count: zones.length,
      zones,
    });
  } catch (error) {
    console.error("Get Shipping Zones Error:", error);

    if (res.headersSent) return;

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve shipping zones",
    });
  }
});

// ADD SHIPPING ZONE
router.post("/", verifyAdmin, async (req, res) => {
  try {
    const {
      governorate,
      cost,
      deliveryDays,
      active = true,
      notes = "",
    } = req.body;

    if (
      typeof governorate !== "string" ||
      !governorate.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Governorate is required",
      });
    }

    const shippingCost = Number(cost);
    const days = Number(deliveryDays);

    if (!Number.isFinite(shippingCost) || shippingCost < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipping cost",
      });
    }

    if (!Number.isInteger(days) || days < 1) {
      return res.status(400).json({
        success: false,
        message: "Delivery days must be at least 1",
      });
    }

    if (typeof active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Active must be true or false",
      });
    }

    const normalizedGovernorate = governorate.trim();

    const existing = await shippingCollection
      .where("governorate", "==", normalizedGovernorate)
      .limit(1)
      .get();

    if (!existing.empty) {
      return res.status(409).json({
        success: false,
        message: "This governorate already exists",
      });
    }

    const zone = {
      governorate: normalizedGovernorate,
      cost: shippingCost,
      deliveryDays: days,
      active,
      notes: String(notes).trim(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const docRef = await shippingCollection.add(zone);

    return res.status(201).json({
      success: true,
      message: "Shipping zone added successfully",
      zone: {
        id: docRef.id,
        ...zone,
      },
    });
  } catch (error) {
    console.error("Add Shipping Zone Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add shipping zone",
    });
  }
});

// UPDATE SHIPPING ZONE
router.patch("/:id", verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    const zoneRef = shippingCollection.doc(id);
    const zoneSnapshot = await zoneRef.get();

    if (!zoneSnapshot.exists && !id.startsWith("default-")) {
      return res.status(404).json({
        success: false,
        message: "Shipping zone not found",
      });
    }

    const updates = {};

    const allowedFields = [
      "governorate",
      "cost",
      "deliveryDays",
      "active",
      "notes",
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.governorate !== undefined) {
      if (
        typeof updates.governorate !== "string" ||
        !updates.governorate.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid governorate",
        });
      }

      updates.governorate = updates.governorate.trim();

      const duplicate = await shippingCollection
        .where("governorate", "==", updates.governorate)
        .get();

      const hasDuplicate = duplicate.docs.some(
        (doc) => doc.id !== id
      );

      if (hasDuplicate) {
        return res.status(409).json({
          success: false,
          message: "This governorate already exists",
        });
      }
    }

    if (updates.cost !== undefined) {
      updates.cost = Number(updates.cost);

      if (
        !Number.isFinite(updates.cost) ||
        updates.cost < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid shipping cost",
        });
      }
    }

    if (updates.deliveryDays !== undefined) {
      updates.deliveryDays = Number(updates.deliveryDays);

      if (
        !Number.isInteger(updates.deliveryDays) ||
        updates.deliveryDays < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid delivery days",
        });
      }
    }

    if (updates.active !== undefined) {
      if (typeof updates.active !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "Active must be true or false",
        });
      }
    }

    if (updates.notes !== undefined) {
      updates.notes = String(updates.notes).trim();
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided",
      });
    }

    updates.updatedAt = new Date();

    if (zoneSnapshot.exists) {
      await zoneRef.update(updates);
    } else {
      // تعديل سعر افتراضي لأول مرة: بيتحفظ كمنطقة حقيقية في Firestore
      const { defaultZoneFor } = require("./governorates");
      const governorateName =
        updates.governorate ||
        id.replace("default-", "").replace(/-/g, " ");
      const fallback =
        defaultZoneFor(
          governorateName.replace(/\b\w/g, (c) => c.toUpperCase())
        ) || {};
      await zoneRef.set({
        governorate: fallback.governorate || governorateName,
        governorateAr: fallback.governorateAr || "",
        cost: fallback.cost ?? 0,
        deliveryDays: fallback.deliveryDays ?? 3,
        active: true,
        notes: "",
        ...updates,
        createdAt: new Date(),
      });
    }

    const updatedSnapshot = await zoneRef.get();

    return res.status(200).json({
      success: true,
      message: "Shipping zone updated successfully",
      zone: {
        id,
        ...updatedSnapshot.data(),
      },
    });
  } catch (error) {
    console.error("Update Shipping Zone Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update shipping zone",
    });
  }
});

// DELETE SHIPPING ZONE
router.delete("/:id", verifyAdmin, async (req, res) => {
  try {
    const zoneRef = shippingCollection.doc(req.params.id);
    const zoneSnapshot = await zoneRef.get();

    if (!zoneSnapshot.exists) {
      return res.status(404).json({
        success: false,
        message: "Shipping zone not found",
      });
    }

    await zoneRef.delete();

    return res.status(200).json({
      success: true,
      message: "Shipping zone deleted successfully",
    });
  } catch (error) {
    console.error("Delete Shipping Zone Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete shipping zone",
    });
  }
});

module.exports = router;