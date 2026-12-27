const express = require("express");
const Business = require("../models/Business");
const { requireSelectedBusiness } = require("../middleware/requireAdmin");

const router = express.Router();

const MAX_BASE64_LENGTH = 3_500_000;

const isValidImageValue = (value) => {
  if (typeof value !== "string") return false;
  if (value === "") return true;
  if (value.startsWith("https://") || value.startsWith("/uploads/")) return true;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
};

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

// Protected: Owner updates café profile details & cover image
router.put("/details", requireSelectedBusiness, async (req, res) => {
  try {
    const {
      name,
      address,
      timings,
      freeGiftThreshold,
      freeGiftItem,
      deliveryRule,
      coverImage,
      image,
    } = req.body || {};

    const updates = {};

    if (typeof name === "string" && name.trim()) {
      updates.name = name.trim();
    }
    if (typeof address === "string") updates.address = address.trim();
    if (typeof timings === "string") updates.timings = timings.trim();
    if (typeof freeGiftItem === "string") updates.freeGiftItem = freeGiftItem.trim();
    if (typeof deliveryRule === "string") updates.deliveryRule = deliveryRule.trim();

    if (freeGiftThreshold !== undefined) {
      if (freeGiftThreshold === null || freeGiftThreshold === "") {
        updates.freeGiftThreshold = null;
      } else {
        const numericThreshold = Number(freeGiftThreshold);
        if (!Number.isFinite(numericThreshold) || numericThreshold < 0) {
          return res.status(400).json({ error: "Invalid free gift threshold." });
        }
        updates.freeGiftThreshold = numericThreshold;
      }
    }

    const nextImage = coverImage !== undefined ? coverImage : image;
    if (nextImage !== undefined) {
      if (!isValidImageValue(nextImage)) {
        return res.status(400).json({
          error: "Invalid image format. Use JPEG, PNG, WebP, or HTTPS URL.",
        });
      }
      if (nextImage.startsWith("data:image/") && nextImage.length > MAX_BASE64_LENGTH) {
        return res.status(413).json({
          error: "Compressed image is too large to save.",
        });
      }
      updates.coverImage = nextImage;
    }

    const updated = await Business.findByIdAndUpdate(
      req.businessId,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    )
      .select("-pinHash")
      .lean();

    if (!updated) {
      return res.status(404).json({ error: "Café not found." });
    }

    return res.json({ business: updated });
  } catch (err) {
    console.error("PUT /api/cafes/details failed:", err);
    if (err.name === "ValidationError") {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: "Failed to save café details." });
  }
});

// Protected: Owner updates default delivery rider phone
router.put("/rider", requireSelectedBusiness, async (req, res) => {
  try {
    const cleanPhone = String(req.body?.riderPhone || "")
      .replace(/\D/g, "")
      .slice(-10);

    if (cleanPhone.length !== 10) {
      return res
        .status(400)
        .json({ error: "Please provide a valid 10-digit rider mobile number." });
    }

    const updated = await Business.findByIdAndUpdate(
      req.businessId,
      { $set: { riderPhone: cleanPhone } },
      { returnDocument: "after", runValidators: true }
    )
      .select("-pinHash")
      .lean();

    if (!updated) {
      return res.status(404).json({ error: "Café not found." });
    }

    return res.json({ business: updated });
  } catch (err) {
    console.error("PUT /api/cafes/rider failed:", err);
    return res.status(500).json({ error: "Failed to save default rider number." });
  }
});

// Protected: Owner updates their own menu items
router.put("/menu", requireSelectedBusiness, async (req, res) => {
  try {
    const { menu } = req.body;
    if (!Array.isArray(menu)) {
      return res.status(400).json({ error: "Invalid menu array." });
    }

    const sanitizedMenu = menu.map((item) => {
      const img = typeof item?.image === "string" ? item.image : "";
      if (img && !isValidImageValue(img)) {
        throw new Error("INVALID_MENU_IMAGE");
      }
      if (img.startsWith("data:image/") && img.length > MAX_BASE64_LENGTH) {
        throw new Error("MENU_IMAGE_TOO_LARGE");
      }
      return {
        ...item,
        name: String(item?.name || "").trim(),
        price: Number(item?.price || 0),
        image: img,
        available: item?.available !== false,
      };
    });

    const updated = await Business.findByIdAndUpdate(
      req.businessId,
      { $set: { menu: sanitizedMenu } },
      { returnDocument: "after", runValidators: true }
    )
      .select("-pinHash")
      .lean();

    if (!updated) {
      return res.status(404).json({ error: "Café not found." });
    }

    return res.json({ business: updated, menu: updated.menu });
  } catch (err) {
    if (err.message === "INVALID_MENU_IMAGE") {
      return res.status(400).json({ error: "Invalid menu item image format." });
    }
    if (err.message === "MENU_IMAGE_TOO_LARGE") {
      return res.status(413).json({ error: "Menu item image is too large." });
    }
    console.error("PUT /api/cafes/menu failed:", err);
    return res.status(500).json({ error: "Failed to update menu." });
  }
});

module.exports = router;