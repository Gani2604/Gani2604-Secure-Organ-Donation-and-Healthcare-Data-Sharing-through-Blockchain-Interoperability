/**
 * Fix Admin2 with CORRECT wallet address from MetaMask
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

async function fixCorrectWallet() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected\n');

    const UserSchema = new mongoose.Schema({
      walletAddress: String,
      name: String,
      email: String,
      role: String,
      hospitalId: String,
      verified: Boolean
    }, { timestamps: true });

    const User = mongoose.models.User || mongoose.model('User', UserSchema);

    // The CORRECT wallet address from MetaMask (from error screenshot)
    const correctWallet = '0xd06bdfde11e5c7f09e5debd109d1b5810190997';
    
    // Find existing Admin2 by email
    const admin2 = await User.findOne({ email: 'd.gani2604@gmail.com' });

    if (admin2) {
      console.log('✅ Found existing Admin2:');
      console.log('   Old wallet:', admin2.walletAddress);
      console.log('   Name:', admin2.name);
      console.log();

      console.log('🔄 Updating to CORRECT wallet address from MetaMask...');
      console.log('   New wallet:', correctWallet);
      console.log();

      admin2.walletAddress = correctWallet;
      await admin2.save();

      console.log('✅ Updated successfully!');
    } else {
      console.log('⚠️ No existing Admin2 found, creating new one...\n');

      await User.create({
        walletAddress: correctWallet,
        name: 'Admin2',
        email: 'd.gani2604@gmail.com',
        role: 'admin',
        hospitalId: 'HOSP002',
        verified: true
      });

      console.log('✅ Admin2 created with correct wallet!');
    }

    console.log('\n🎯 Admin2 Login Details:');
    console.log('   Wallet:', correctWallet);
    console.log('   Email: d.gani2604@gmail.com');
    console.log('   Role: admin');
    console.log('   Hospital: HOSP002 (City Medical Center)');
    console.log('\n📝 Now refresh browser and try logging in!\n');

    await mongoose.disconnect();
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

fixCorrectWallet();
