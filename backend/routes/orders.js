const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const { requireSelectedBusiness } = require('../middleware/requireAdmin');

const router = express.Router();
router.use(requireSelectedBusiness);

router.get('/', async (req, res) => {
  const orders = await Order.find({ businessId: req.businessId }).sort({ createdAt: -1 });
  return res.json(orders);
});

router.patch('/:id/status', async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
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

module.exports = router;
