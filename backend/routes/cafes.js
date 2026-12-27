const express = require("express");
const Business = require("../models/Business");
const { requireSelectedBusiness } = require("../middleware/requireAdmin");

const router = express.Router();

// Public: List all joined cafés for Home Page (/)
router.get("/", async (req, res) => {
  try {
    const cafes = await Business.find({})
      .select(
        "name slug address coverImage timings freeGiftThreshold freeGiftItem deliveryRule menu"
      )
      .sort({ createdAt: -1 })
      .lean();
    return res.json(cafes);
  } catch (err) {
    console.error("GET /api/cafes failed:", err);
    return res.status(500).json({ error: "Failed to load cafés." });
  }
});

// Public: Get single café details & menu by slug (/:slug)
router.get("/:slug", async (req, res) => {
  try {
    const slug = String(req.params.slug || "")
      .trim()
      .toLowerCase();
    const cafe = await Business.findOne({ slug }).select("-pinHash").lean();
    if (!cafe) return res.status(404).json({ error: "Café not found." });
    return res.json(cafe);
  } catch (err) {
    console.error("GET /api/cafes/:slug failed:", err);
    return res.status(500).json({ error: "Failed to load café." });
  }
});

// Protected: Owner updates their own menu items
router.put("/menu", requireSelectedBusiness, async (req, res) => {
  try {
    const { menu } = req.body;
    if (!Array.isArray(menu)) {
      return res.status(400).json({ error: "Invalid menu array." });
    }

    const updated = await Business.findByIdAndUpdate(
      req.businessId,
      { $set: { menu } },
      { returnDocument: "after" }
    )
      .select("-pinHash")
      .lean();

    return res.json(updated);
  } catch (err) {
    console.error("PUT /api/cafes/menu failed:", err);
    return res.status(500).json({ error: "Failed to update menu." });
  }
});

module.exports = router;