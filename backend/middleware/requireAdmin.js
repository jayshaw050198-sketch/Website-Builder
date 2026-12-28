const jwt = require('jsonwebtoken');

function requireAdmin(req, res, next) {
  const token = req.cookies?.admin_token;
  if (!token) return res.status(401).json({ error: 'Unauthorized: Please log in.' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.admin = decoded;
   req.businessId = decoded.businessId || decoded.cafeId || decoded.id || decoded._id || null;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }
}

function requireSelectedBusiness(req, res, next) {
  requireAdmin(req, res, () => {
    if (!req.businessId) return res.status(403).json({ error: 'Complete business setup first.' });
    next();
  });
}

requireAdmin.requireAdmin = requireAdmin;
requireAdmin.requireSelectedBusiness = requireSelectedBusiness;
module.exports = requireAdmin;
