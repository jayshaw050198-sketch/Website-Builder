const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { requireSelectedBusiness } = require('../middleware/requireAdmin');

const router = express.Router();

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Rider phone pushes GPS directly by orderId (no admin cookie on rider's phone)
router.post('/:id/location', async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  const heading = Number(req.body.heading) || 0;

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'Valid lat and lng are required.' });
  }

  const updated = await Order.findByIdAndUpdate(
    req.params.id,
    {
      riderLocation: { lat, lng, heading, updatedAt: new Date() },
      status: 'out_for_delivery'
    },
    { new: true }
  );

  if (!updated) return res.status(404).json({ error: 'Order not found.' });
  return res.json({ ok: true, riderLocation: updated.riderLocation });
});

// Admin-only routes scoped to the selected business
router.use(requireSelectedBusiness);

router.get('/', async (req, res) => {
  const orders = await Order.find({ businessId: req.businessId }).sort({ createdAt: -1 });
  return res.json(orders);
});

router.patch('/:id/status', async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  const allowed = ['new', 'preparing', 'out_for_delivery', 'delivered'];
  if (!allowed.includes(req.body.status)) {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  const updated = await Order.findOneAndUpdate(
    { _id: req.params.id, businessId: req.businessId },
    { status: req.body.status },
    { new: true }
  );
  if (!updated) return res.status(404).json({ error: 'Order not found.' });
  return res.json(updated);
});

router.post('/:id/dispatch-rider', async (req, res) => {
  if (!isValidId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }

  const order = await Order.findOne({ _id: req.params.id, businessId: req.businessId });
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const origin = String(req.body.origin || '').replace(/\/$/, '');
  const riderLink = origin ? `${origin}/rider/${order._id}` : `/rider/${order._id}`;
  const trackLink = origin ? `${origin}/track/${order._id}` : `/track/${order._id}`;

  order.status = 'out_for_delivery';
  order.messages = order.messages || [];
  order.messages.push({
    sender: 'system',
    type: 'live_tracking',
    text: 'Your rider has been dispatched. Live GPS tracking is active below.',
    riderUrl: riderLink,
    trackUrl: trackLink,
    location:
      order.riderLocation?.lat != null && order.riderLocation?.lng != null
        ? { lat: order.riderLocation.lat, lng: order.riderLocation.lng }
        : undefined,
    createdAt: new Date()
  });

  await order.save();
  return res.json(order);
});

module.exports = router;