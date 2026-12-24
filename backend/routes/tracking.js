const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Business = require('../models/Business');

const router = express.Router();

// 1. CUSTOMER: Poll live order status + rider GPS coordinates
router.get('/:orderId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
      return res.status(400).json({ error: 'Invalid tracking ID.' });
    }
    const order = await Order.findById(req.params.orderId).select(
      'cafeSlug customerName orderType address items freeGiftAdded totalAmount status riderPhone riderLocation createdAt'
    );
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const cafe = await Business.findOne({ slug: order.cafeSlug }).select('name phone riderPhone address');
    return res.json({
      order,
      cafeName: cafe?.name || 'Café',
      cafePhone: cafe?.phone || '',
      riderPhone: order.riderPhone || cafe?.riderPhone || ''
    });
  } catch {
    return res.status(500).json({ error: 'Failed to load tracking info.' });
  }
});

// 2. RIDER: Push live GPS coordinates from rider's mobile browser
router.post('/:orderId/location', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: 'Valid lat and lng required.' });
    }

    const updated = await Order.findByIdAndUpdate(
      req.params.orderId,
      {
        $set: {
          status: 'out_for_delivery',
          riderLocation: { lat, lng, updatedAt: new Date() }
        }
      },
      { returnDocument: 'after' }
    );

    if (!updated) return res.status(404).json({ error: 'Order not found.' });
    return res.json({ ok: true, status: updated.status });
  } catch {
    return res.status(500).json({ error: 'Failed to update rider location.' });
  }
});

// 3. RIDER: Mark order delivered right from rider's phone
router.post('/:orderId/delivered', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.orderId)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }
    await Order.findByIdAndUpdate(req.params.orderId, { $set: { status: 'delivered' } });
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Failed to mark delivered.' });
  }
});

module.exports = router;
