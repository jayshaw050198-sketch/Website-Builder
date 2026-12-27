const express = require("express");
const { GoogleGenAI, Type } = require("@google/genai");
const { Agent, setGlobalDispatcher } = require("undici");
const Order = require("../models/Order");
const Business = require("../models/Business");

setGlobalDispatcher(new Agent({ connect: { timeout: 30000, family: 4 } }));

const router = express.Router();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const createOrderDeclaration = {
  name: "createOrder",
  description: "Save a confirmed customer order ONLY after showing bill summary and getting confirmation.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      customerName: { type: Type.STRING },
      customerPhone: { type: Type.STRING },
      orderType: { type: Type.STRING, description: "delivery, pickup, or dine-in" },
      address: { type: Type.STRING },
      items: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            qty: { type: Type.NUMBER },
            price: { type: Type.NUMBER },
          },
          required: ["name", "qty", "price"],
        },
      },
      freeGiftAdded: { type: Type.BOOLEAN },
      totalAmount: { type: Type.NUMBER },
    },
    required: ["customerName", "customerPhone", "orderType", "address", "items", "freeGiftAdded", "totalAmount"],
  },
};

router.post("/", async (req, res) => {
  try {
    const { messages, cafeSlug, tableNumber } = req.body;
    const cafe = await Business.findOne({ slug: String(cafeSlug || "").toLowerCase() });
    if (!cafe || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Valid cafeSlug and messages are required." });
    }

    // Strip Base64 image & _id so the prompt stays tiny and fast
    const availableMenu = (cafe.menu || [])
      .filter((m) => m.available !== false)
      .map(({ name, price, category }) => ({
        name,
        price,
        category: category || "Menu",
      }));

    const tableNote = tableNumber
      ? `- DINE-IN ORDER (Table ${tableNumber}): The customer scanned the QR code at Table ${tableNumber}. Do NOT ask for delivery address or pickup. Set orderType = "dine-in" and address = "Table ${tableNumber}". Only collect Items, Name, and 10-digit Phone.`
      : `- Collect step-by-step: Items, Delivery/Pickup, Name, 10-digit Phone, Address (if delivery).`;

    const systemInstruction = `
You are the AI Order Concierge for "${cafe.name}" (${cafe.address}).
Reply in the customer's language (English, Hindi, Hinglish, or Odia).

MENU (ONLY sell items listed here at exact prices):
${JSON.stringify(availableMenu)}

RULES:
- Timings: ${cafe.timings} | Delivery: ${cafe.deliveryRule}
- FREE GIFT: Subtotal >= ₹${cafe.freeGiftThreshold} gets 1x FREE ${cafe.freeGiftItem} (₹0). Remind if close; auto-include once reached and set freeGiftAdded = true.
${tableNote}
- Show itemized bill and ask "Shall I confirm your order?" BEFORE calling createOrder.
`;

    const firstUserIdx = messages.findIndex((m) => m.role === "user");
    const rawSlice = firstUserIdx >= 0 ? messages.slice(firstUserIdx) : messages;

    const contents = [];
    for (const m of rawSlice) {
      const text = String(m?.text || "").trim();
      if (!text) continue;
      const role = m.role === "user" ? "user" : "model";
      const prev = contents[contents.length - 1];
      if (prev && prev.role === role) {
        prev.parts[0].text += `\n${text}`;
      } else {
        contents.push({ role, parts: [{ text }] });
      }
    }

    if (contents.length === 0) {
      return res.status(400).json({ error: "At least one non-empty message is required." });
    }

    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite"];
    let response;
    let lastError;

    for (const model of models) {
      try {
        response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.3,
            tools: [{ functionDeclarations: [createOrderDeclaration] }],
          },
        });
        break;
      } catch (err) {
        lastError = err;
        console.error(`Model ${model} failed:`, err.status, err.message);
        if ([503, 429, 404].includes(err.status) || err.message?.includes("fetch failed")) continue;
        throw err;
      }
    }

    if (!response) {
      console.error("All models failed. Last error:", lastError?.message);
      return res.status(503).json({
        reply: "⚠️ AI is busy right now—please try again in a moment.",
        orderCreated: false,
      });
    }

    const call = response?.functionCalls?.[0];
    if (call && call.name === "createOrder") {
      const type = call.args.orderType?.toLowerCase();
      const normalizedType =
        type === "dine-in" || tableNumber
          ? "dine-in"
          : type === "pickup"
          ? "pickup"
          : "delivery";

      const saved = await Order.create({
        businessId: cafe._id,
        cafeSlug: cafe.slug,
        customerName: call.args.customerName,
        customerPhone: call.args.customerPhone,
        orderType: normalizedType,
        address: tableNumber
          ? `Table ${tableNumber}`
          : call.args.address || "Counter Pickup",
        items: call.args.items || [],
        freeGiftAdded: Boolean(call.args.freeGiftAdded),
        totalAmount: Number(call.args.totalAmount) || 0,
        status: "new",
      });

      const shortId = saved._id.toString().slice(-4).toUpperCase();
      const confirmationNote = tableNumber
        ? `We'll bring your order to Table ${tableNumber} shortly.`
        : `${cafe.name} will call ${saved.customerPhone} shortly.`;

      return res.json({
        reply: `✅ Order Confirmed! (#${shortId})\nThank you, ${saved.customerName}! Your ₹${saved.totalAmount} order is received. ${confirmationNote}`,
        orderCreated: true,
        orderId: saved._id,
      });
    }

    if (!response.text) {
      return res.json({
        reply: "⚠️ I didn't catch a clear reply from the assistant. Please try sending your message again.",
        orderCreated: false,
      });
    }

    return res.json({ reply: response.text, orderCreated: false });
  } catch (err) {
    console.error("Chat Error:", err.message);
    return res.json({ reply: "⚠️ Network is slow—please tap Send again.", orderCreated: false });
  }
});

module.exports = router;