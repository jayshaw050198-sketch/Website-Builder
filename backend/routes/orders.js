// Helper: free OpenStreetMap geocoding (no API key needed)
async function geocodeAddress(address) {
  try {
    const query = encodeURIComponent(`${address}, Rourkela, Odisha, India`);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${query}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "CafeDeliveryApp/1.0" }
    });
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon)
      };
    }
  } catch (err) {
    console.error("Geocode failed:", err.message);
  }
  return null;
}

// POST /api/orders/:orderId/dispatch-rider
router.post("/:orderId/dispatch-rider", async (req, res) => {
  try {
    const { orderId } = req.params;
    const origin = req.body.origin || "https://website-builder-1-fmlx.onrender.com";

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: "Order not found." });

    // 1. Geocode customer address -> { lat, lng }
    const customerLocation = await geocodeAddress(order.address || "");
    if (customerLocation) {
      order.customerLocation = customerLocation;
    }

    order.status = "out_for_delivery";

    const trackUrl = `${origin}/track/${order._id}`;
    const riderUrl = `${origin}/rider/${order._id}`;

    // 2. Push live tracking card into customer AI chat
    if (!Array.isArray(order.messages)) order.messages = [];
    order.messages.push({
      sender: "system",
      type: "live_tracking",
      text: customerLocation
        ? "Rider assigned! Your destination pin is locked on the map. Waiting for rider GPS..."
        : "Rider assigned! Waiting for rider to turn on live GPS...",
      trackUrl,
      riderUrl,
      customerLocation: customerLocation || null,
      createdAt: new Date()
    });

    await order.save();
    return res.json(order);
  } catch (err) {
    console.error("dispatch-rider error:", err);
    return res.status(500).json({ error: "Failed to dispatch rider." });
  }
});