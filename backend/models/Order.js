const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, default: 1, min: 1 },
    image: { type: String, default: "" },
  },
  { _id: false }
);

const coordinateSchema = new mongoose.Schema(
  {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ["customer", "admin", "rider", "system"],
      default: "system",
    },
    type: {
      type: String,
      enum: ["text", "live_tracking", "status_update"],
      default: "text",
    },
    text: { type: String, default: "" },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    trackUrl: { type: String, default: "" },
    riderUrl: { type: String, default: "" },
    customerLocation: { type: coordinateSchema, default: null },
    riderLocation: { type: coordinateSchema, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    cafeSlug: { type: String, required: true, index: true },
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      index: true,
    },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    orderType: {
      type: String,
      enum: ["delivery", "pickup", "dine_in"],
      default: "delivery",
    },
    address: { type: String, default: "" },
    items: { type: [orderItemSchema], default: [] },
    freeGiftAdded: { type: Boolean, default: false },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["new", "preparing", "out_for_delivery", "delivered", "cancelled"],
      default: "new",
      index: true,
    },
    riderPhone: { type: String, default: "" },
    customerLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    riderLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);