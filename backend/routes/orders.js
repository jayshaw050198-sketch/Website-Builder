const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();
const Order = require("../models/Order");
const requireAdmin = require("../middleware/requireAdmin");

function getCafeScope(req) {
  const businessId =
    req.businessId ||
    req.admin?.businessId ||
    req.user?.businessId ||
    req.business?._id ||
    null;
  const cafeSlug =
    req.admin?.slug ||
    req.user?.cafeSlug ||
    req.user?.slug ||
    req.business?.slug ||
    null;

  const conditions = [];
  if (businessId) conditions.push({ businessId });
  if (cafeSlug) conditions.push({ cafeSlug: String(cafeSlug).toLowerCase() });
  return conditions;
}

async function geocodeAddress(address) {
  try {
    if (!address || !address.trim()) return null;
    const query = encodeURIComponent(`${address}, Rourkela, Odisha, India`);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${query}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "CafeDeliveryApp/1.0" },
    });
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    }
  } catch (err) {
    console.error("Geocode failed:", err.message);
  }
  return null;
}

// GET /api/orders - Scoped strictly to logged-in cafe
router.get("/", requireAdmin, async (req, res) => {
  try {
    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res.status(403).json({ error: "No cafe scope associated with this account." });
    }
    const orders = await Order.find({ $or: conditions }).sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return res.status(500).json({ error: "Failed to load orders." });
  }
});

// GET /api/orders/rider-queue - Must stay ABOVE /:orderId
router.get("/rider-queue", async (req, res) => {
  try {
    const phone = String(req.query.phone || "").replace(/\D/g, "").slice(-10);
    const cafeSlug = String(req.query.cafeSlug || "").trim().toLowerCase();

    const filter = { status: "out_for_delivery" };
    if (phone.length === 10) filter.riderPhone = phone;
    if (cafeSlug) filter.cafeSlug = cafeSlug;

    const orders = await Order.find(filter)
      .select(
        "cafeSlug customerName customerPhone address items totalAmount status riderPhone riderLocation customerLocation createdAt"
      )
      .sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    console.error("GET /api/orders/rider-queue error:", err);
    return res.status(500).json({ error: "Failed to load rider queue." });
  }
});

router.post("/:orderId/dispatch-rider", requireAdmin, async (req, res) => {
  try {
    const { orderId } = req.params;
    const rawRider = String(req.body.riderPhone || "").replace(/\D/g, "").slice(-10);

    if (rawRider.length !== 10) {
      return res.status(400).json({ error: "Valid 10-digit rider mobile number is required." });
    }

    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res.status(403).json({ error: "No cafe scope associated." });
    }

    const order = await Order.findOne({ _id: orderId, $or: conditions });
    if (!order) return res.status(404).json({ error: "Order not found for this cafe." });

    order.riderPhone = rawRider;

    const customerLocation = await geocodeAddress(order.address || "");
    if (customerLocation) order.customerLocation = customerLocation;

    order.status = "out_for_delivery";

    if (!Array.isArray(order.messages)) order.messages = [];
    order.messages.push({
      sender: "system",
      type: "rider_assigned",
      text: `Your order is out for delivery! Rider contact: +91${rawRider}`,
      orderId: order._id,
      riderPhone: rawRider,
      customerLocation: customerLocation || null,
      createdAt: new Date(),
    });

    await order.save();
    return res.json(order);
  } catch (err) {
    console.error("dispatch-rider error:", err);
    return res.status(500).json({ error: "Failed to dispatch rider." });
  }
});

router.patch("/:orderId/status", requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["new", "preparing", "out_for_delivery", "delivered", "cancelled"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status value." });
    }

    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res.status(403).json({ error: "No cafe scope associated." });
    }

    const order = await Order.findOneAndUpdate(
      { _id: req.params.orderId, $or: conditions },
      { $set: { status } },
      { new: true }
    );
    if (!order) return res.status(404).json({ error: "Order not found for this cafe." });
    return res.json(order);
  } catch (err) {
    console.error("PATCH /status error:", err);
    return res.status(500).json({ error: "Failed to update status." });
  }
});

router.post("/:orderId/dispatch-rider", requireAdmin, async (req, res) => {
  try {
    const { orderId } = req.params;
    const origin = req.body.origin || "https://website-builder-1-fmlx.onrender.com";
    const rawRider = String(req.body.riderPhone || "").replace(/\D/g, "").slice(-10);

    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res.status(403).json({ error: "No cafe scope associated." });
    }

    const order = await Order.findOne({ _id: orderId, $or: conditions });
    if (!order) return res.status(404).json({ error: "Order not found for this cafe." });

    if (rawRider.length === 10) order.riderPhone = rawRider;

    const customerLocation = await geocodeAddress(order.address || "");
    if (customerLocation) order.customerLocation = customerLocation;

    order.status = "out_for_delivery";

    const trackUrl = `${origin}/track/${order._id}`;
    const riderUrl = `${origin}/rider-dashboard`;

    if (!Array.isArray(order.messages)) order.messages = [];
    order.messages.push({
      sender: "system",
      type: "live_tracking",
      text: "Your rider is on the way! Our delivery partner has been assigned and is heading out with your order. Tap below to view live tracking on the map.",
      orderId: order._id,
      trackUrl,
      riderUrl,
      customerLocation: customerLocation || null,
      createdAt: new Date(),
    });

    await order.save();
    return res.json(order);
  } catch (err) {
    console.error("dispatch-rider error:", err);
    return res.status(500).json({ error: "Failed to dispatch rider." });
  }
});

router.get("/:orderId", async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json(order);
  } catch {
    return res.status(400).json({ error: "Invalid order ID." });
  }
});

router.post("/:orderId/messages", async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) return res.status(400).json({ error: "Message text is required." });

    const sender = ["customer", "admin", "rider", "system"].includes(req.body?.sender)
      ? req.body.sender
      : "customer";

    const order = await Order.findByIdAndUpdate(
      req.params.orderId,
      {
        $push: {
          messages: {
            sender,
            type: "text",
            text,
            orderId: req.params.orderId,
            createdAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json({ messages: order.messages });
  } catch (err) {
    console.error("POST /api/orders/:orderId/messages error:", err);
    return res.status(400).json({ error: "Failed to save message." });
  }
});

module.exports = router;