const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    price: { type: Number, required: true },
    qty: { type: Number, required: true, default: 1 }
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    sender: { type: String, enum: ['system', 'admin', 'customer', 'rider'], default: 'system' },
    type: { type: String, enum: ['text', 'live_tracking'], default: 'text' },
    text: { type: String, required: true },
    riderUrl: { type: String, default: '' },
    trackUrl: { type: String, default: '' },
    location: {
      lat: Number,
      lng: Number
    },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business' },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    address: { type: String, required: true },
    orderType: { type: String, default: 'delivery' },
    items: [orderItemSchema],
    totalAmount: { type: Number, required: true },
    freeGiftAdded: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['new', 'preparing', 'out_for_delivery', 'delivered'],
      default: 'new'
    },
    riderLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      heading: { type: Number, default: 0 },
      updatedAt: { type: Date, default: null }
    },
    messages: { type: [messageSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);