/**
 * Grant PATIENT_ROLE to a wallet address
 * 
 * Usage: node grant-patient-role.js <WALLET_ADDRESS>
 */

const { ethers } = require('ethers');

const ACCESS_CONTROL_ADDRESS = '0x912a1E80bfDBea25653E71d9fE45936D45F1398C';
const GANACHE_URL = 'http://127.0.0.1:7545';
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY || '0xb636b66e634e87701b6c6047d80e8e15bf8efa0dd8cdbe35b31c73e77c0c0a47';

const ACCESS_CONTROL_ABI = [
  'function grantRole(bytes32 role, address account) public',
  'function hasRole(bytes32 role, address account) public view returns (bool)',
  'function PATIENT_ROLE() public view returns (bytes32)'
];

async function grantPatientRole(patientAddress) {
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
    
    console.log('🔍 Getting PATIENT_ROLE hash...');
    const PATIENT_ROLE = await accessControl.PATIENT_ROLE();
    console.log(`   PATIENT_ROLE: ${PATIENT_ROLE}`);
    
    console.log(`\n👤 Checking if ${patientAddress} already has PATIENT_ROLE...`);
    const hasRole = await accessControl.hasRole(PATIENT_ROLE, patientAddress);
    
    if (hasRole) {
      console.log('✅ Address already has PATIENT_ROLE!');
      return;
    }
    
    console.log('⏳ Granting PATIENT_ROLE...');
    const tx = await accessControl.grantRole(PATIENT_ROLE, patientAddress);
    console.log(`   Transaction hash: ${tx.hash}`);
    
    console.log('⏳ Waiting for confirmation...');
    const receipt = await tx.wait();
    console.log(`   Confirmed in block: ${receipt.blockNumber}`);
    
    console.log('\n✅ PATIENT_ROLE granted successfully!');
    console.log(`\n🎉 ${patientAddress} can now:`);
    console.log('   - Grant consent to doctors');
    console.log('   - Revoke consent');
    console.log('   - Upload EHR records');
    console.log('   - View access logs');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Get wallet address from command line
const patientAddress = process.argv[2];

if (!patientAddress) {
  console.error('❌ Usage: node grant-patient-role.js <WALLET_ADDRESS>');
  console.error('\nExample:');
  console.error('   node grant-patient-role.js 0xE72D820147576dBD3C4E5b806e4195654C4557dA');
  process.exit(1);
}

if (!ethers.isAddress(patientAddress)) {
  console.error('❌ Invalid Ethereum address');
  process.exit(1);
}

grantPatientRole(patientAddress);
