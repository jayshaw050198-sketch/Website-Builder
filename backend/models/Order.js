const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', required: true, index: true },
    cafeSlug: { type: String, required: true, index: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true },
    orderType: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },
    address: { type: String, default: 'Counter Pickup' },
    items: [{ name: String, qty: Number, price: Number }],
    freeGiftAdded: { type: Boolean, default: false },
    totalAmount: { type: Number, required: true },
    status: { type: String, enum: ['new', 'preparing', 'out_for_delivery', 'delivered'], default: 'new' },
    riderPhone: { type: String, default: '' },
    riderLocation: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
      updatedAt: { type: Date, default: null }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
