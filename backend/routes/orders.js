const express = require("express");
const router = express.Router();
const Order = require("../models/Order");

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

// GET /api/orders - Fetch all orders (newest first)
router.get("/", async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    console.error("GET /api/orders error:", err);
    return res.status(500).json({ error: "Failed to load orders." });
  }
});

// PATCH /api/orders/:orderId/status - Update order status
router.patch("/:orderId/status", async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["new", "preparing", "out_for_delivery", "delivered", "cancelled"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Invalid status value." });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.orderId,
      { $set: { status } },
      { new: true }
    );
    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json(order);
  } catch (err) {
    console.error("PATCH /status error:", err);
    return res.status(500).json({ error: "Failed to update status." });
  }
});

// POST /api/orders/:orderId/dispatch-rider
// Updates riderPhone, geocodes address, marks out_for_delivery, pushes customer chat message
router.post("/:orderId/dispatch-rider", async (req, res) => {
  try {
    const { orderId } = req.params;
    const origin = req.body.origin || "https://website-builder-1-fmlx.onrender.com";
    const rawRider = String(req.body.riderPhone || "").replace(/\D/g, "").slice(-10);

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });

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


// GET /api/orders/rider-queue - Active deliveries for RiderDashboard without admin cookie
router.get("/rider-queue", async (req, res) => {
  try {
    const phone = String(req.query.phone || "").replace(/\D/g, "").slice(-10);
    const filter = { status: "out_for_delivery" };
    if (phone.length === 10) {
      filter.riderPhone = phone;
    }

    const orders = await Order.find(filter)
      .select("cafeSlug customerName customerPhone address items totalAmount status riderPhone riderLocation customerLocation createdAt")
      .sort({ createdAt: -1 });
    return res.json(orders);
  } catch (err) {
    console.error("GET /api/orders/rider-queue error:", err);
    return res.status(500).json({ error: "Failed to load rider queue." });
  }
});

// GET /api/orders/:orderId - Single order thread for CustomerChat
router.get("/:orderId", async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });
    return res.json(order);
  } catch (err) {
    return res.status(400).json({ error: "Invalid order ID." });
  }
});

// POST /api/orders/:orderId/messages - Append customer/rider/admin chat message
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