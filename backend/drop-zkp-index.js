const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

async function dropIndex() {
  try {
    console.log('🔗 Connecting to MongoDB Atlas...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');
    
    const db = mongoose.connection.db;
    const collection = db.collection('donorrecords');
    
    console.log('📋 Listing current indexes...');
    const indexes = await collection.indexes();
    console.log(indexes);
    
    // Drop the zkpProof.proofId unique index
    console.log('\n🗑️  Dropping zkpProof.proofId_1 index...');
    try {
      await collection.dropIndex('zkpProof.proofId_1');
      console.log('✅ Index dropped successfully');
    } catch (error) {
      console.log('⚠️  Index may not exist:', error.message);
    }
    
    console.log('\n📋 Remaining indexes:');
    const remainingIndexes = await collection.indexes();
    console.log(remainingIndexes);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
  }
}

dropIndex();
