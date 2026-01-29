const mongoose = require('mongoose');
require('dotenv').config();

async function verifyAllocations() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Check organallocations collection
    console.log('📊 Checking organallocations collection...');
    const allocations = await mongoose.connection.db.collection('organallocations').find({}).toArray();
    console.log(`Found ${allocations.length} total allocations\n`);
    
    if (allocations.length > 0) {
      console.log('📋 Allocations:');
      allocations.forEach((alloc, idx) => {
        console.log(`\n${idx + 1}. ID: ${alloc._id}`);
        console.log(`   AllocationId: ${alloc.allocationId}`);
        console.log(`   Patient: ${alloc.patientName} (${alloc.patientAddress})`);
        console.log(`   Donor: ${alloc.donorName} (${alloc.donorAddress})`);
        console.log(`   Organ: ${alloc.organType}`);
        console.log(`   Urgency: ${alloc.urgencyLevel}`);
        console.log(`   Status: ${alloc.status}`);
        console.log(`   Compatibility: ${alloc.compatibilityScore}%`);
      });
      
      console.log('\n\n📊 Status breakdown:');
      const pending = allocations.filter(a => a.status === 'pending').length;
      const approved = allocations.filter(a => a.status === 'approved').length;
      const rejected = allocations.filter(a => a.status === 'rejected').length;
      console.log(`   Pending: ${pending}`);
      console.log(`   Approved: ${approved}`);
      console.log(`   Rejected: ${rejected}`);
    }
    
    // Check for the incorrectly named collection
    console.log('\n\n🔍 Checking for incorrect collection name...');
    try {
      const wrongCollection = await mongoose.connection.db.collection('organallo cations').find({}).toArray();
      if (wrongCollection.length > 0) {
        console.log(`⚠️  WARNING: Found ${wrongCollection.length} records in "organallo cations" (with space)!`);
        console.log('   This collection should not exist. The script should have dropped it.');
      } else {
        console.log('✅ No records in incorrect collection');
      }
    } catch (error) {
      console.log('✅ Incorrect collection does not exist');
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

verifyAllocations();
