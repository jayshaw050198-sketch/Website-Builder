const express = require("express");
const router = express.Router();
const Order = require("../models/Order");
const Business = require("../models/Business");

// GET /api/track/:orderId - Public live tracking snapshot for customer map
router.get("/:orderId", async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).select(
      "cafeSlug businessId customerName orderType address items freeGiftAdded totalAmount status riderPhone riderLocation customerLocation createdAt"
    );

    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    let cafeName = order.cafeSlug || "Cafe";
    if (order.businessId) {
      const biz = await Business.findById(order.businessId).select("name");
      if (biz?.name) cafeName = biz.name;
    }

    return res.json({ order, cafeName });
  } catch (err) {
    console.error("GET /api/track/:orderId error:", err);
    return res.status(400).json({ error: "Invalid order ID." });
  }
});

// POST /api/track/:orderId/location - Rider GPS heartbeat
router.post("/:orderId/location", async (req, res) => {
  try {
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return res.status(400).json({ error: "Valid numeric lat and lng are required." });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.orderId,
      {
        $set: {
          riderLocation: {
            lat,
            lng,
            updatedAt: new Date(),
          },
        },
      },
      { new: true }
    ).select("status riderLocation");

    if (!order) {
      return res.status(404).json({ error: "Order not found." });
    }

    return res.json({
      ok: true,
      status: order.status,
      riderLocation: order.riderLocation,
    });
  } catch (err) {
    console.error("POST /api/track/:orderId/location error:", err);
    return res.status(400).json({ error: "Failed to update rider location." });
  }
});

module.exports = router;