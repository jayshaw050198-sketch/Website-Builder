const mongoose = require('mongoose');

const adminAuthSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    pinHash: { type: String, required: true },
    activeBusinessId: { type: mongoose.Schema.Types.ObjectId, ref: 'Business', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminAuth', adminAuthSchema);
