const mongoose = require('mongoose');
require('dotenv').config();

async function createMultiplePledgesTest() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    const walletAddress = '0xe72d820147576dbd3c4e5b806e4195654c4557da'; // Patient wallet
    
    console.log('📝 Creating multiple pledges from same wallet...\n');
    
    // Pledge 1: Self (patient themselves)
    const pledge1 = await mongoose.connection.db.collection('donorpledges').insertOne({
      donorAddress: walletAddress.toLowerCase(),
      registeredBy: walletAddress.toLowerCase(),
      relation: 'self',
      name: 'Ganesh Kumar (Self)',
      age: 35,
      bloodType: 2, // B+
      organs: [0, 1], // Heart, Liver
      medicalHistoryHash: 'hash123self',
      contactInfo: 'ganesh@example.com',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created pledge 1 (Self): ${pledge1.insertedId}`);
    
    // Pledge 2: Spouse
    const pledge2 = await mongoose.connection.db.collection('donorpledges').insertOne({
      donorAddress: '0xspouse1234567890123456789012345678901234',
      registeredBy: walletAddress.toLowerCase(),
      relation: 'spouse',
      name: 'Priya Kumar (Spouse)',
      age: 32,
      bloodType: 0, // O+
      organs: [2, 3], // Kidney, Lungs
      medicalHistoryHash: 'hash456spouse',
      contactInfo: 'priya@example.com',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created pledge 2 (Spouse): ${pledge2.insertedId}`);
    
    // Pledge 3: Parent
    const pledge3 = await mongoose.connection.db.collection('donorpledges').insertOne({
      donorAddress: '0xparent1234567890123456789012345678901234',
      registeredBy: walletAddress.toLowerCase(),
      relation: 'parent',
      name: 'Ravi Kumar (Father)',
      age: 60,
      bloodType: 2, // B+
      organs: [0], // Heart only
      medicalHistoryHash: 'hash789parent',
      contactInfo: 'ravi@example.com',
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    console.log(`✅ Created pledge 3 (Parent): ${pledge3.insertedId}`);
    
    console.log('\n📊 Verification:');
    const allPledges = await mongoose.connection.db.collection('donorpledges').find({
      registeredBy: walletAddress.toLowerCase()
    }).toArray();
    
    console.log(`Total pledges registered by ${walletAddress}: ${allPledges.length}`);
    allPledges.forEach((pledge, idx) => {
      console.log(`  ${idx + 1}. ${pledge.name} (${pledge.relation}) - Status: ${pledge.status}`);
    });
    
    console.log('\n✅ Test data created successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

createMultiplePledgesTest();
