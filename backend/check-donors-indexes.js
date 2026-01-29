const mongoose = require('mongoose');
require('dotenv').config();

async function checkDonorsAndIndexes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    console.log('=== CHECKING INDEXES ON donorpledges ===');
    const indexes = await mongoose.connection.db.collection('donorpledges').indexes();
    console.log(JSON.stringify(indexes, null, 2));
    
    console.log('\n=== CHECKING DONOR STATUSES ===');
    const donorStatuses = await mongoose.connection.db.collection('donorpledges').aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]).toArray();
    console.log(JSON.stringify(donorStatuses, null, 2));
    
    console.log('\n=== ALL DONORS (showing key fields) ===');
    const donors = await mongoose.connection.db.collection('donorpledges').find({}).toArray();
    donors.forEach((donor, idx) => {
      console.log(`\nDonor ${idx + 1}:`);
      console.log(`  _id: ${donor._id}`);
      console.log(`  donorAddress: ${donor.donorAddress}`);
      console.log(`  name: ${donor.name}`);
      console.log(`  status: ${donor.status}`);
      console.log(`  createdAt: ${donor.createdAt}`);
    });
    
    console.log(`\n📊 Total donors: ${donors.length}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

checkDonorsAndIndexes();
