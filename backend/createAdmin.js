require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const AdminAuth = require('./models/AdminAuth');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    const username = 'velvetadmin'; // <-- change to your preferred username
    const pin = '2580';             // <-- change to your preferred 4+ digit PIN

    const pinHash = await bcrypt.hash(pin, 12);

    await AdminAuth.findOneAndUpdate(
      { username },
      { username, pinHash },
      { upsert: true, new: true }
    );

    console.log(`✅ Admin saved! Login with -> Username: "${username}" | PIN: "${pin}"`);
    process.exit(0);
  } catch (err) {
    console.error('❌ Error seeding admin:', err.message);
    process.exit(1);
  }
}

seed();
