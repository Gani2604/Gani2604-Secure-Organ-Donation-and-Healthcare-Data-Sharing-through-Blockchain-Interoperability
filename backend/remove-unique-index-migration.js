const mongoose = require('mongoose');
require('dotenv').config();

async function removeDonorAddressIndex() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Backup current data first
    console.log('📦 STEP 1: Backing up current donors...');
    const donors = await mongoose.connection.db.collection('donorpledges').find({}).toArray();
    const fs = require('fs');
    const backupPath = './donors-backup-' + Date.now() + '.json';
    fs.writeFileSync(backupPath, JSON.stringify(donors, null, 2));
    console.log(`✅ Backed up ${donors.length} donors to: ${backupPath}\n`);
    
    // Check existing indexes
    console.log('📊 STEP 2: Current indexes:');
    const indexes = await mongoose.connection.db.collection('donorpledges').indexes();
    indexes.forEach(idx => {
      console.log(`  - ${idx.name}: ${JSON.stringify(idx.key)} ${idx.unique ? '(UNIQUE)' : ''}`);
    });
    
    // Drop the unique index
    console.log('\n🗑️ STEP 3: Dropping unique index on donorAddress...');
    try {
      await mongoose.connection.db.collection('donorpledges').dropIndex('donorAddress_1');
      console.log('✅ Successfully dropped donorAddress_1 index\n');
    } catch (error) {
      console.log(`⚠️ Could not drop index: ${error.message}\n`);
    }
    
    // Verify indexes after change
    console.log('📊 STEP 4: Indexes after removal:');
    const newIndexes = await mongoose.connection.db.collection('donorpledges').indexes();
    newIndexes.forEach(idx => {
      console.log(`  - ${idx.name}: ${JSON.stringify(idx.key)} ${idx.unique ? '(UNIQUE)' : ''}`);
    });
    
    console.log('\n✅ Migration complete! You can now register multiple donors per wallet.');
    console.log(`📦 Backup saved at: ${backupPath}`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

removeDonorAddressIndex();
