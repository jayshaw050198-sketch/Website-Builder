const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const AdminAuth = require('../models/AdminAuth');
const Business = require('../models/Business');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();
const isProd =
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.RENDER) ||
  Boolean(process.env.PUBLIC_BACKEND_URL?.startsWith('https://'));

const cookieOptions = {
  httpOnly: true,
  path: '/',
  sameSite: isProd ? 'none' : 'lax',
  secure: isProd,
  maxAge: 90 * 24 * 60 * 60 * 1000 // 90 days
};



const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many failed attempts. Please try again in 15 minutes.' }
});

// FOUNDER ONLY: Generate a unique Username + PIN when a café pays for a subscription
router.post('/create-partner', async (req, res) => {
  try {
    const { masterSecret, username, pin } = req.body;
    if (!masterSecret || masterSecret !== process.env.MASTER_ADMIN_SECRET) {
      return res.status(403).json({ error: 'Invalid Founder Master Key.' });
    }

    const cleanUser = String(username || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const cleanPin = String(pin || '').trim();

    if (cleanUser.length < 3 || cleanPin.length < 4) {
      return res.status(400).json({ error: 'Username (3+ chars) and PIN (4+ digits) required.' });
    }

    const exists = await AdminAuth.findOne({ username: cleanUser });
    if (exists) {
      return res.status(409).json({ error: `Username "${cleanUser}" already exists.` });
    }

    const pinHash = await bcrypt.hash(cleanPin, 12);
    await AdminAuth.create({ username: cleanUser, pinHash, activeBusinessId: null });

    return res.status(201).json({
      ok: true,
      username: cleanUser,
      pin: cleanPin,
      message: `Partner account "${cleanUser}" created!`
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create partner account.' });
  }
});

// STEP 1: Owner Login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    const pin = String(req.body.pin || '').trim();

    if (!username || !pin) {
      return res.status(400).json({ error: 'Please enter both Username and Security PIN.' });
    }

    const admin = await AdminAuth.findOne({ username });
    if (!admin || !(await bcrypt.compare(pin, admin.pinHash))) {
      return res.status(401).json({ error: 'Wrong Username or PIN. Access Denied.' });
    }

    const business = admin.activeBusinessId
      ? await Business.findById(admin.activeBusinessId).select('-pinHash')
      : null;

    const token = jwt.sign(
      {
        adminId: admin._id.toString(),
        username: admin.username,
        businessId: business ? business._id.toString() : null,
        slug: business ? business.slug : null
      },
      process.env.JWT_SECRET,
      { expiresIn: '90d' }
    );

    res.cookie('admin_token', token, cookieOptions);
    return res.json({
      authenticated: true,
      needsSetup: !business,
      business
    });
  } catch (err) {
    return res.status(500).json({ error: 'Authentication server error.' });
  }
});

// STEP 2: Save Business Details + Cover Image
router.post('/setup', requireAdmin, async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const slug = String(req.body.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10);
    const riderPhone = String(req.body.riderPhone || '').replace(/\D/g, '').slice(-10);
    const address = String(req.body.address || '').trim();
    const coverImage =
      String(req.body.coverImage || '').trim() ||
      'https://unsplash.com';

    if (!name || !slug || phone.length !== 10 || !address) {
      return res.status(400).json({ error: 'Shop name, link slug, 10-digit phone, and address are required.' });
    }

    const taken = await Business.findOne({ slug });
    if (taken && String(taken._id) !== String(req.businessId)) {
      return res.status(409).json({ error: `The link "/${slug}" is already used by another café.` });
    }

    const admin = await AdminAuth.findById(req.admin.adminId);
    if (!admin) return res.status(401).json({ error: 'Admin account not found.' });

    const business = req.businessId
      ? await Business.findByIdAndUpdate(
          req.businessId,
          { $set: { name, slug, phone, riderPhone, address, coverImage } },
          { returnDocument: 'after' }
        ).select('-pinHash')
      : await Business.create({
          name,
          slug,
          phone,
          riderPhone,
          address,
          coverImage,
          pinHash: admin.pinHash
        });

    await AdminAuth.findByIdAndUpdate(admin._id, { activeBusinessId: business._id });

    const token = jwt.sign(
      {
        adminId: admin._id.toString(),
        username: admin.username,
        businessId: business._id.toString(),
        slug: business.slug
      },
      process.env.JWT_SECRET,
      { expiresIn: '90d' }
    );

    res.cookie('admin_token', token, cookieOptions);
    return res.json({ authenticated: true, needsSetup: false, business });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save business details.' });
  }
});

router.get('/me', requireAdmin, async (req, res) => {
  if (!req.businessId) {
    return res.status(401).json({ authenticated: false, error: 'Missing session business' });
  }

  const business = await Business.findById(req.businessId).select('-pinHash');
  if (!business) {
    return res.status(404).json({ authenticated: false, needsSetup: true, business: null });
  }

  return res.json({ authenticated: true, needsSetup: false, business });
});
router.post('/logout', (req, res) => {
  res.clearCookie('admin_token', {
    httpOnly: true,
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd
  });
  return res.json({ authenticated: false });
});

module.exports = router;
