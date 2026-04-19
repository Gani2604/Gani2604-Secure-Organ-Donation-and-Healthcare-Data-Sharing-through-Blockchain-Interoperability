/**
 * Blockchain Event System Migration Script
 * Run this after deploying updated contracts
 */

const { blockchainEventListener } = require('./dist/services/blockchainEventListener');
const mongoose = require('mongoose');
require('dotenv').config();

async function migrate() {
  console.log('🚀 Starting Blockchain Event Migration...\n');

  try {
    // Step 1: Connect to MongoDB
    console.log('📦 Step 1: Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/medlink');
    console.log('✅ MongoDB connected\n');

    // Step 2: Initialize event listener
    console.log('🎧 Step 2: Initializing event listener...');
    await blockchainEventListener.initialize();
    console.log('✅ Event listener initialized\n');

    // Step 3: Sync historical events
    console.log('📥 Step 3: Syncing historical blockchain events...');
    console.log('   This may take a few minutes depending on blockchain history...\n');
    
    const fromBlock = parseInt(process.env.SYNC_FROM_BLOCK || '0');
    const toBlock = process.env.SYNC_TO_BLOCK || 'latest';
    
    console.log(`   Syncing from block ${fromBlock} to ${toBlock}...`);
    await blockchainEventListener.syncHistoricalEvents(fromBlock, toBlock);
    console.log('✅ Historical events synced\n');

    // Step 4: Verify data
    console.log('🔍 Step 4: Verifying synced data...');
    const BlockchainEvent = require('./dist/models/BlockchainEvent').default;
    
    const totalEvents = await BlockchainEvent.countDocuments();
    const donorEvents = await BlockchainEvent.countDocuments({ event: 'DonorRegistered' });
    const requestEvents = await BlockchainEvent.countDocuments({ event: 'RequestCreated' });
    const verifiedEvents = await BlockchainEvent.countDocuments({ event: 'DonorVerified' });
    
    console.log(`   Total events: ${totalEvents}`);
    console.log(`   - DonorRegistered: ${donorEvents}`);
    console.log(`   - RequestCreated: ${requestEvents}`);
    console.log(`   - DonorVerified: ${verifiedEvents}`);
    console.log('✅ Verification complete\n');

    // Step 5: Display sample event
    if (totalEvents > 0) {
      console.log('📄 Sample Event Data:');
      const sampleEvent = await BlockchainEvent.findOne({ event: 'DonorRegistered' });
      if (sampleEvent) {
        console.log('   Event:', sampleEvent.event);
        console.log('   Transaction:', sampleEvent.transactionHash);
        console.log('   Block:', sampleEvent.blockNumber);
        console.log('   Data:', JSON.stringify(sampleEvent.data, null, 2));
      }
    }

    console.log('\n✅ Migration completed successfully!');
    console.log('\n📋 Next Steps:');
    console.log('   1. Restart backend server: npm run dev');
    console.log('   2. Navigate to Admin → Blockchain Events');
    console.log('   3. Verify events appear with full details');
    console.log('   4. Test new donor registration');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

// Run migration
migrate();
