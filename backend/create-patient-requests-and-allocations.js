const mongoose = require('mongoose');
require('dotenv').config();

async function createPatientRequestsAndAllocations() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    // Step 1: Create organ requests from patients
    console.log('📝 Step 1: Creating organ requests from patients...\n');
    
    const request1 = await mongoose.connection.db.collection('organrequests').insertOne({
      requestId: `REQ-${Date.now()}-001`,
      patientAddress: '0xpatient001aaa1234567890123456789012345678',
      patientName: 'John Smith',
      age: 45,
      bloodType: 'B+',
      organType: 'heart',
      urgency: 'critical',
      status: 'pending',
      medicalCondition: 'Advanced heart failure, requires immediate transplant',
      doctorNotes: 'Patient in critical condition, priority case',
      hospitalId: 'HOSP001',
      priority: 1,
      createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
      updatedAt: new Date()
    });
    console.log(`✅ Created request 1 (John Smith - Critical Heart): ${request1.insertedId}`);
    
    const request2 = await mongoose.connection.db.collection('organrequests').insertOne({
      requestId: `REQ-${Date.now()}-002`,
      patientAddress: '0xpatient002ccc1234567890123456789012345678',
      patientName: 'Maria Garcia',
      age: 38,
      bloodType: 'O+',
      organType: 'kidney',
      urgency: 'urgent',
      status: 'pending',
      medicalCondition: 'End-stage renal disease, on dialysis for 18 months',
      doctorNotes: 'Urgent kidney transplant needed, good candidate',
      hospitalId: 'HOSP002',
      priority: 2,
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      updatedAt: new Date()
    });
    console.log(`✅ Created request 2 (Maria Garcia - Urgent Kidney): ${request2.insertedId}`);
    
    const request3 = await mongoose.connection.db.collection('organrequests').insertOne({
      requestId: `REQ-${Date.now()}-003`,
      patientAddress: '0xpatient003eee1234567890123456789012345678',
      patientName: 'Robert Williams',
      age: 52,
      bloodType: 'B+',
      organType: 'liver',
      urgency: 'high',
      status: 'pending',
      medicalCondition: 'Cirrhosis, end-stage liver disease',
      doctorNotes: 'High priority liver transplant case',
      hospitalId: 'HOSP001',
      priority: 3,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      updatedAt: new Date()
    });
    console.log(`✅ Created request 3 (Robert Williams - High Liver): ${request3.insertedId}\n`);
    
    // Step 2: Clear old allocations
    console.log('🗑️  Step 2: Clearing old allocations...');
    await mongoose.connection.db.collection('organallocations').deleteMany({});
    console.log('✅ Cleared\n');
    
    // Step 3: Create organ allocations matching patient requests with donors
    console.log('📝 Step 3: Creating organ allocations...\n');
    
    const allocation1 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-001`,
      requestId: `REQ-${Date.now()}-001`,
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
    
    const allocation2 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-002`,
      requestId: `REQ-${Date.now()}-002`,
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
    
    const allocation3 = await mongoose.connection.db.collection('organallocations').insertOne({
      allocationId: `ALLOC-${Date.now()}-003`,
      requestId: `REQ-${Date.now()}-003`,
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
    console.log(`✅ Created allocation 3 (High Liver): ${allocation3.insertedId}\n`);
    
    // Step 4: Verification
    console.log('📊 Step 4: Verification:');
    const patientRequests = await mongoose.connection.db.collection('organrequests').find({ status: 'pending' }).toArray();
    const allocations = await mongoose.connection.db.collection('organallocations').find({ status: 'pending' }).toArray();
    
    console.log(`✅ Patient Requests Created: ${patientRequests.length}`);
    patientRequests.forEach((req, idx) => {
      const organType = typeof req.organType === 'string' ? req.organType : 'UNKNOWN';
      const urgency = typeof req.urgency === 'string' ? req.urgency : 'UNKNOWN';
      console.log(`  ${idx + 1}. ${req.patientName} - ${organType.toUpperCase()} (${urgency.toUpperCase()})`);
    });
    
    console.log(`\n✅ Allocations Created: ${allocations.length}`);
    allocations.forEach((alloc, idx) => {
      console.log(`  ${idx + 1}. ${alloc.patientName} → ${alloc.donorName} - ${alloc.organType.toUpperCase()} (${alloc.urgencyLevel.toUpperCase()}) - ${alloc.compatibilityScore}%`);
    });
    
    console.log('\n✅ Complete! Patient requests and allocations created successfully!');
    console.log('\n🎯 Next Steps:');
    console.log('1. Refresh admin dashboard');
    console.log('2. Go to "Organ Allocation" tab');
    console.log('3. You should see 3 pending matches with patient names');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

createPatientRequestsAndAllocations();
