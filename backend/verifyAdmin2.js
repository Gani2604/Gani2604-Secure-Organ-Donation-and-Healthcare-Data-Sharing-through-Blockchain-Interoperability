/**
 * Verify Admin2 Registration and Fix Case Sensitivity
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

async function verifyAndFixAdmin2() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    const UserSchema = new mongoose.Schema({
      walletAddress: { type: String, required: true },
      name: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, enum: ['admin', 'doctor', 'patient'], required: true },
      hospitalId: { type: String },
      verified: { type: Boolean, default: false }
    }, { timestamps: true });

    const User = mongoose.models.User || mongoose.model('User', UserSchema);

    // Check all variations of the wallet address
    const walletAddresses = [
      '0xd06BdFdfe11e5C7f09e5deBd109d1B5810190997', // Original
      '0xd06bdfde11e5c7f09e5debd109d1b5810190997'  // Lowercase (from error)
    ];

    console.log('🔍 Searching for Admin2 user with different case variations...\n');

    for (const addr of walletAddresses) {
      const user = await User.findOne({ walletAddress: addr });
      if (user) {
        console.log(`✅ Found user with address: ${addr}`);
        console.log('📋 User details:', {
          walletAddress: user.walletAddress,
          name: user.name,
          email: user.email,
          role: user.role,
          hospitalId: user.hospitalId,
          verified: user.verified
        });
        console.log();
      }
    }

    // Try case-insensitive search
    const allUsers = await User.find({});
    console.log(`📊 Total users in database: ${allUsers.length}\n`);
    
    const admin2Users = allUsers.filter(u => 
      u.walletAddress.toLowerCase().includes('d06bdfde11e5c7f09e5debd109d1b5810190997')
    );

    if (admin2Users.length > 0) {
      console.log('✅ Found Admin2 user(s) with case-insensitive search:');
      admin2Users.forEach(u => {
        console.log('   - Wallet:', u.walletAddress);
        console.log('     Name:', u.name);
        console.log('     Role:', u.role);
        console.log('     Hospital:', u.hospitalId);
        console.log();
      });

      // Update to lowercase for consistency
      const targetWallet = '0xd06bdfde11e5c7f09e5debd109d1b5810190997';
      const existingUser = admin2Users[0];
      
      console.log('🔄 Updating wallet address to lowercase for consistency...');
      console.log(`   From: ${existingUser.walletAddress}`);
      console.log(`   To:   ${targetWallet}\n`);
      
      existingUser.walletAddress = targetWallet;
      await existingUser.save();
      console.log('✅ Wallet address updated successfully!');
      console.log('✅ Admin2 can now login with this wallet\n');
    } else {
      console.log('⚠️ No Admin2 user found with the expected wallet');
      console.log('This should not happen - user was found earlier but filtered out\n');
    }

    console.log('\n🎉 Admin2 verification complete!');
    console.log('\n📝 Next: Try logging in again with MetaMask');
    console.log('   Wallet: 0xd06bdfde11e5c7f09e5debd109d1b5810190997\n');

    await mongoose.disconnect();
    console.log('✅ Disconnected from MongoDB');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

verifyAndFixAdmin2();
