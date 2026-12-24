const mongoose = require('mongoose');

const menuItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  category: { type: String, default: 'Specials' },
  image: {
    type: String,
    default: 'https://unsplash.com'
  },
  available: { type: Boolean, default: true }
});

const businessSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true },
    riderPhone: { type: String, default: '' },
    address: { type: String, required: true },
    coverImage: {
      type: String,
      default: 'https://unsplash.com'
    },
    timings: { type: String, default: '11:00 AM – 10:30 PM' },
    freeGiftThreshold: { type: Number, default: 300 },
    freeGiftItem: { type: String, default: 'Classic Iced Cold Coffee' },
    deliveryRule: { type: String, default: 'Free delivery within 3 km' },
    pinHash: { type: String, required: true },
    menu: {
      type: [menuItemSchema],
      default: [
        {
          name: 'Paneer Tikka Roll',
          price: 140,
          category: 'Rolls',
          image: 'https://unsplash.com',
          available: true
        },
        {
          name: 'Chicken Seekh Roll',
          price: 170,
          category: 'Rolls',
          image: 'https://unsplash.com',
          available: true
        },
        {
          name: 'Peri-Peri Fries',
          price: 110,
          category: 'Sides',
          image: 'https://unsplash.com',
          available: true
        },
        {
          name: 'Cold Coffee',
          price: 120,
          category: 'Beverages',
          image: 'https://unsplash.com',
          available: true
        }
      ]
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Business', businessSchema);
