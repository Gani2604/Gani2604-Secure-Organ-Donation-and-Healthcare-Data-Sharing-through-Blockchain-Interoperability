const mongoose = require('mongoose');
require('dotenv').config();

async function cleanupAndRecreate() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Drop the incorrectly named collection
    console.log('🗑️  Dropping incorrect collection "organallo cations"...');
    try {
      await mongoose.connection.db.collection('organallo cations').drop();
      console.log('✅ Dropped incorrect collection\n');
    } catch (error) {
      console.log('⚠️  Collection may not exist or already dropped\n');
    }
    
    // Check current organallocations
    console.log('📊 Checking organallocations collection...');
    const existing = await mongoose.connection.db.collection('organallocations').find({}).toArray();
    console.log(`Found ${existing.length} existing allocations\n`);
    
    if (existing.length > 0) {
      console.log('🗑️  Clearing existing allocations...');
      await mongoose.connection.db.collection('organallocations').deleteMany({});
      console.log('✅ Cleared\n');
    }
    
    console.log('📝 Creating test organ allocation matches...\n');
    
    // Allocation 1: Critical Heart Match
    const allocation1 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-001`,
      requestId: 'REQ001',
      donorPledgeId: '69086bb8c55983bbfa68b4c9',
      patientAddress: '0xpatient001aaa1234567890123456789012345678',
      patientName: 'John Smith',
      donorAddress: '0xe72d820147576dbd3c4e5b806e4195654c4557da',
      donorName: 'Ganesh Kumar',
      organType: 'heart',
      bloodType: 'B+',
      urgencyLevel: 'critical',
      compatibilityScore: 92,
      bloodTypeMatch: 'perfect',
      suggestedBy: '0xdoctor001bbb1234567890123456789012345678',
      suggestedByName: 'Dr. Sarah Johnson',
      suggestionDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      doctorRemarks: 'Excellent match. Patient is in critical condition and requires immediate transplant. Donor has perfect blood type match and high compatibility score.',
      status: 'pending',
      allocatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created allocation 1 (Critical Heart): ${allocation1.insertedId}`);
    
    // Allocation 2: Urgent Kidney Match
    const allocation2 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-002`,
      requestId: 'REQ002',
      donorPledgeId: '69086bb9c55983bbfa68b4ca',
      patientAddress: '0xpatient002ccc1234567890123456789012345678',
      patientName: 'Maria Garcia',
      donorAddress: '0xspouse1234567890123456789012345678901234',
      donorName: 'Priya Kumar',
      organType: 'kidney',
      bloodType: 'O+',
      urgencyLevel: 'urgent',
      compatibilityScore: 88,
      bloodTypeMatch: 'compatible',
      suggestedBy: '0xdoctor002ddd1234567890123456789012345678',
      suggestedByName: 'Dr. Michael Chen',
      suggestionDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      doctorRemarks: 'Good match with high compatibility. Patient has been on dialysis for 18 months. Compatible blood type with strong tissue match.',
      status: 'pending',
      allocatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created allocation 2 (Urgent Kidney): ${allocation2.insertedId}`);
    
    // Allocation 3: High Liver Match
    const allocation3 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-003`,
      requestId: 'REQ003',
      donorPledgeId: '69086413a5c0162f40280031',
      patientAddress: '0xpatient003eee1234567890123456789012345678',
      patientName: 'Robert Williams',
      donorAddress: '0xe72d820147576dbd3c4e5b806e4195654c4557da',
      donorName: 'Ganesh Kumar',
      organType: 'liver',
      bloodType: 'B+',
      urgencyLevel: 'high',
      compatibilityScore: 85,
      bloodTypeMatch: 'perfect',
      suggestedBy: '0xdoctor003fff1234567890123456789012345678',
      suggestedByName: 'Dr. Emily Brown',
      suggestionDate: new Date(Date.now() - 5 * 60 * 60 * 1000),
      doctorRemarks: 'Suitable liver donor match. Patient has end-stage liver disease. Perfect blood type match with acceptable tissue compatibility.',
      status: 'pending',
      allocatedAt: new Date(Date.now() - 5 * 60 * 60 * 1000),
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created allocation 3 (High Liver): ${allocation3.insertedId}`);
    
    console.log('\n📊 Verification:');
    const allAllocations = await mongoose.connection.db.collection('organallocations').find({
      status: 'pending'
    }).toArray();
    
    console.log(`Total pending allocations: ${allAllocations.length}`);
    allAllocations.forEach((allocation, idx) => {
      console.log(`  ${idx + 1}. ${allocation.patientName} (${allocation.urgencyLevel.toUpperCase()}) - ${allocation.organType.toUpperCase()} - Compatibility: ${allocation.compatibilityScore}%`);
    });
    
    console.log('\n✅ Test allocation data created successfully!');
    console.log('\n🎯 Next Steps:');
    console.log('1. Refresh admin dashboard');
    console.log('2. Go to "Organ Allocation" tab');
    console.log('3. You should see 3 pending matches');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

cleanupAndRecreate();
