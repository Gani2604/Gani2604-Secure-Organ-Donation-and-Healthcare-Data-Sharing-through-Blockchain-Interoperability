/**
 * Fix Admin2 Wallet Address Case
 */

const mongoose = require('mongoose');

const MONGODB_URI = 'mongodb+srv://ganesh04:1234567890@cluster0.3fnawcq.mongodb.net/medlink?retryWrites=true&w=majority&appName=Cluster0';

async function fixAdmin2Wallet() {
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

    // Find Admin2 by email
    const admin2 = await User.findOne({ email: 'd.gani2604@gmail.com' });

    if (!admin2) {
      console.log('❌ Admin2 user not found by email!');
      process.exit(1);
    }

    console.log('✅ Found Admin2:');
    console.log('   Current wallet:', admin2.walletAddress);
    console.log('   Name:', admin2.name);
    console.log('   Role:', admin2.role);
    console.log('   Hospital:', admin2.hospitalId);
    console.log();

    // Update to lowercase
    const newWallet = admin2.walletAddress.toLowerCase();
    console.log('🔄 Updating wallet address...');
    console.log('   From:', admin2.walletAddress);
    console.log('   To:  ', newWallet);
    console.log();

    admin2.walletAddress = newWallet;
    await admin2.save();

    console.log('✅ Wallet address updated successfully!');
    console.log('\n🎯 Admin2 Login Details:');
    console.log('   Wallet:', newWallet);
    console.log('   Email:', admin2.email);
    console.log('   Role:', admin2.role);
    console.log('\n📝 Next: Refresh your browser and try logging in again\n');

    await mongoose.disconnect();
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
}

fixAdmin2Wallet();
