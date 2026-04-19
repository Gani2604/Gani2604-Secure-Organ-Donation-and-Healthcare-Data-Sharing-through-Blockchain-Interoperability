/**
 * Grant DOCTOR_ROLE to a wallet address
 * 
 * Usage: node grant-doctor-role.js <WALLET_ADDRESS>
 */

const { ethers } = require('ethers');

const ACCESS_CONTROL_ADDRESS = '0x912a1E80bfDBea25653E71d9fE45936D45F1398C';
const GANACHE_URL = 'http://127.0.0.1:7545';
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY || '0xb636b66e634e87701b6c6047d80e8e15bf8efa0dd8cdbe35b31c73e77c0c0a47';

const ACCESS_CONTROL_ABI = [
  'function grantRole(bytes32 role, address account) public',
  'function hasRole(bytes32 role, address account) public view returns (bool)',
  'function DOCTOR_ROLE() public view returns (bytes32)'
];

async function grantDoctorRole(doctorAddress) {
  try {
    console.log('🔗 Connecting to Ganache...');
    const provider = new ethers.JsonRpcProvider(GANACHE_URL);
    
    console.log('🔑 Loading admin wallet...');
    const adminWallet = new ethers.Wallet(ADMIN_PRIVATE_KEY, provider);
    console.log(`   Admin: ${adminWallet.address}`);
    
    console.log('📜 Connecting to AccessControl contract...');
    const accessControl = new ethers.Contract(
      ACCESS_CONTROL_ADDRESS,
      ACCESS_CONTROL_ABI,
      adminWallet
    );
    
    console.log('🔍 Getting DOCTOR_ROLE hash...');
    const DOCTOR_ROLE = await accessControl.DOCTOR_ROLE();
    console.log(`   DOCTOR_ROLE: ${DOCTOR_ROLE}`);
    
    console.log(`\n👨‍⚕️ Checking if ${doctorAddress} already has DOCTOR_ROLE...`);
    const hasRole = await accessControl.hasRole(DOCTOR_ROLE, doctorAddress);
    
    if (hasRole) {
      console.log('✅ Address already has DOCTOR_ROLE!');
      return;
    }
    
    console.log('⏳ Granting DOCTOR_ROLE...');
    const tx = await accessControl.grantRole(DOCTOR_ROLE, doctorAddress);
    console.log(`   Transaction hash: ${tx.hash}`);
    
    console.log('⏳ Waiting for confirmation...');
    const receipt = await tx.wait();
    console.log(`   Confirmed in block: ${receipt.blockNumber}`);
    
    console.log('\n✅ DOCTOR_ROLE granted successfully!');
    console.log(`\n🎉 ${doctorAddress} can now:`);
    console.log('   - Access patient EHR records (with consent)');
    console.log('   - View consent grants');
    console.log('   - Approve organ allocations');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Get wallet address from command line
const doctorAddress = process.argv[2];

if (!doctorAddress) {
  console.error('❌ Usage: node grant-doctor-role.js <WALLET_ADDRESS>');
  console.error('\nExample:');
  console.error('   node grant-doctor-role.js 0x3163A00111011af736dC11C253C854BEEd3768ac');
  process.exit(1);
}

if (!ethers.isAddress(doctorAddress)) {
  console.error('❌ Invalid Ethereum address');
  process.exit(1);
}

grantDoctorRole(doctorAddress);
