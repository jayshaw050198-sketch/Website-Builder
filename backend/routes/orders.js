const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();
const Order = require("../models/Order");

// Built-in auth check using your HTTP-only JWT cookie
// (If you already have middleware/auth.js, you can replace this with: const requireAuth = require("../middleware/auth");)
function requireAuth(req, res, next) {
  try {
    const token =
      req.cookies?.token ||
      (req.headers.authorization?.startsWith("Bearer ")
        ? req.headers.authorization.split(" ")[1]
        : null);

    if (!token) {
      return res.status(401).json({ error: "Not authenticated. Please log in." });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session." });
  }
}

function getCafeScope(req) {
  const businessId =
    req.user?.businessId || req.user?.id || req.business?._id || null;
  const cafeSlug =
    req.user?.cafeSlug || req.user?.slug || req.business?.slug || null;

  const conditions = [];
  if (businessId) conditions.push({ businessId });
  if (cafeSlug) conditions.push({ cafeSlug: String(cafeSlug).toLowerCase() });
  return conditions;
}

// Helper: free OpenStreetMap geocoding (Rourkela context)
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
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
      };
    }
  } catch (err) {
    console.error("Geocode failed:", err.message);
  }
  return null;
}

// GET /api/orders - Only orders belonging to the authenticated admin's cafe
router.get("/", requireAuth, async (req, res) => {
  try {
    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res
        .status(403)
        .json({ error: "No cafe scope associated with this account." });
    }

    const orders = await Order.find({ $or: conditions }).sort({
      createdAt: -1,
    });
    return res.json(orders);
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return res.status(500).json({ error: "Failed to load orders." });
  }
});

// GET /api/orders/rider-queue - Active deliveries for RiderDashboard without admin cookie
// IMPORTANT: Keep this ABOVE GET /:orderId
router.get("/rider-queue", async (req, res) => {
  try {
    const phone = String(req.query.phone || "")
      .replace(/\D/g, "")
      .slice(-10);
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

// PATCH /api/orders/:orderId/status - Update order status (scoped to cafe owner)
router.patch("/:orderId/status", requireAuth, async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = [
      "new",
      "preparing",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ];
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
    if (!order) {
      return res.status(404).json({ error: "Order not found for this cafe." });
    }
    return res.json(order);
  } catch (err) {
    console.error("PATCH /status error:", err);
    return res.status(500).json({ error: "Failed to update status." });
  }
});

// POST /api/orders/:orderId/dispatch-rider
// Updates riderPhone, geocodes address, marks out_for_delivery, pushes customer chat message
router.post("/:orderId/dispatch-rider", requireAuth, async (req, res) => {
  try {
    const { orderId } = req.params;
    const origin =
      req.body.origin || "https://website-builder-1-fmlx.onrender.com";
    const rawRider = String(req.body.riderPhone || "")
      .replace(/\D/g, "")
      .slice(-10);

    const conditions = getCafeScope(req);
    if (conditions.length === 0) {
      return res.status(403).json({ error: "No cafe scope associated." });
    }

    const order = await Order.findOne({ _id: orderId, $or: conditions });
    if (!order) {
      return res.status(404).json({ error: "Order not found for this cafe." });
    }

    // 1. Update rider number if admin edited it
    if (rawRider.length === 10) {
      order.riderPhone = rawRider;
    }

    // 2. Geocode customer address -> { lat, lng }
    const customerLocation = await geocodeAddress(order.address || "");
    if (customerLocation) {
      order.customerLocation = customerLocation;
    }

    order.status = "out_for_delivery";

    const trackUrl = `${origin}/track/${order._id}`;
    const riderUrl = `${origin}/rider-dashboard`;

    // 3. Push customer-facing live message into order.messages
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

// GET /api/orders/:orderId - Single order thread for CustomerChat
router.get("/:orderId", async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json(order);
  } catch {
    return res.status(400).json({ error: "Invalid order ID." });
  }
});

// POST /api/orders/:orderId/messages - Append customer/rider/admin chat message
router.post("/:orderId/messages", async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    if (!text) {
      return res.status(400).json({ error: "Message text is required." });
    }

    const sender = ["customer", "admin", "rider", "system"].includes(
      req.body?.sender
    )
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