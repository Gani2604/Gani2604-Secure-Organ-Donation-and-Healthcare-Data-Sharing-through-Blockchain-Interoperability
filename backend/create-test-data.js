// Script to create test pending donor pledges and organ requests for admin dashboard testing
const mongoose = require('mongoose');
require('dotenv').config();

const createTestData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    const db = mongoose.connection.db;

    // Create 2 pending donor pledges
    const testDonors = [
      {
        donorAddress: '0x1234567890123456789012345678901234567890',
        name: 'Test Donor 1',
        age: 30,
        bloodType: 4, // O_POSITIVE
        organs: [0, 2], // HEART, KIDNEY
        medicalHistoryHash: '0xabc123def456',
        contactInfo: 'testdonor1@example.com',
        emergencyContact: {
          name: 'Emergency Contact 1',
          phone: '555-0001',
          relation: 'Spouse'
        },
        status: 'pending',
        blockchainTxHash: '0x1111111111111111111111111111111111111111111111111111111111111111',
        createdAt: new Date(),
        updatedAt: new Date(),
        __v: 0
      },
      {
        donorAddress: '0x2345678901234567890123456789012345678901',
        name: 'Test Donor 2',
        age: 35,
        bloodType: 0, // A_POSITIVE
        organs: [1, 3], // LIVER, LUNGS
        medicalHistoryHash: '0xdef456abc789',
        contactInfo: 'testdonor2@example.com',
        emergencyContact: {
          name: 'Emergency Contact 2',
          phone: '555-0002',
          relation: 'Sibling'
        },
        status: 'pending',
        blockchainTxHash: '0x2222222222222222222222222222222222222222222222222222222222222222',
        createdAt: new Date(Date.now() - 3600000), // 1 hour ago
        updatedAt: new Date(Date.now() - 3600000),
        __v: 0
      }
    ];

    // Insert donors
    const donorResult = await db.collection('donorpledges').insertMany(testDonors);
    console.log(`✅ Created ${donorResult.insertedCount} pending donors`);

    // Create 2 more pending organ requests
    const testRequests = [
      {
        patientAddress: '0x3456789012345678901234567890123456789012',
        organType: 0, // HEART
        urgency: 3, // HIGH
        bloodType: 4, // O_POSITIVE
        medicalReport: 'encrypted_report_1',
        medicalReportHash: '0xreport1hash',
        blockchainTxHash: '0x3333333333333333333333333333333333333333333333333333333333333333',
        status: 'pending',
        priority: 3000,
        hospitalId: 'Test Hospital 1',
        doctorNotes: 'Urgent heart transplant needed',
        createdAt: new Date(Date.now() - 7200000), // 2 hours ago
        updatedAt: new Date(Date.now() - 7200000),
        __v: 0
      },
      {
        patientAddress: '0x4567890123456789012345678901234567890123',
        organType: 2, // KIDNEY
        urgency: 2, // MEDIUM
        bloodType: 0, // A_POSITIVE
        medicalReport: 'encrypted_report_2',
        medicalReportHash: '0xreport2hash',
        blockchainTxHash: '0x4444444444444444444444444444444444444444444444444444444444444444',
        status: 'pending',
        priority: 2000,
        hospitalId: 'Test Hospital 2',
        doctorNotes: 'Kidney transplant for chronic condition',
        createdAt: new Date(Date.now() - 10800000), // 3 hours ago
        updatedAt: new Date(Date.now() - 10800000),
        __v: 0
      }
    ];

    // Insert organ requests
    const requestResult = await db.collection('organrequests').insertMany(testRequests);
    console.log(`✅ Created ${requestResult.insertedCount} pending organ requests`);

    // Verify data
    const pendingDonorsCount = await db.collection('donorpledges').countDocuments({ status: 'pending' });
    const pendingRequestsCount = await db.collection('organrequests').countDocuments({ status: 'pending' });

    console.log('\n=== VERIFICATION ===');
    console.log(`📊 Total pending donors: ${pendingDonorsCount}`);
    console.log(`📊 Total pending requests: ${pendingRequestsCount}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
};

createTestData();
