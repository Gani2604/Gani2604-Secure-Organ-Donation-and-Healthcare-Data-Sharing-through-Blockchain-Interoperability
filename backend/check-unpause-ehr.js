/**
 * Check if EHRRegistry contract is paused and unpause if needed
 */

const { ethers } = require('ethers');

const EHR_REGISTRY_ADDRESS = '0x4A32f43AB87Bb6444078e1c955722a3C0F207f90';
const GANACHE_URL = 'http://127.0.0.1:7545';
const ADMIN_PRIVATE_KEY = process.env.ADMIN_PRIVATE_KEY || '0xb636b66e634e87701b6c6047d80e8e15bf8efa0dd8cdbe35b31c73e77c0c0a47';

const EHR_REGISTRY_ABI = [
  'function paused() public view returns (bool)',
  'function unpause() public',
  'function pause() public'
];

async function checkAndUnpause() {
  try {
    console.log('🔗 Connecting to Ganache...');
    const provider = new ethers.JsonRpcProvider(GANACHE_URL);
    
    console.log('🔑 Loading admin wallet...');
    const adminWallet = new ethers.Wallet(ADMIN_PRIVATE_KEY, provider);
    console.log(`   Admin: ${adminWallet.address}`);
    
    console.log('📜 Connecting to EHRRegistry contract...');
    const ehrRegistry = new ethers.Contract(
      EHR_REGISTRY_ADDRESS,
      EHR_REGISTRY_ABI,
      adminWallet
    );
    
    console.log('\n🔍 Checking if contract is paused...');
    const isPaused = await ehrRegistry.paused();
    console.log(`   Contract paused: ${isPaused}`);
    
    if (isPaused) {
      console.log('\n⏳ Unpausing contract...');
      const tx = await ehrRegistry.unpause();
      console.log(`   Transaction hash: ${tx.hash}`);
      
      console.log('⏳ Waiting for confirmation...');
      const receipt = await tx.wait();
      console.log(`   Confirmed in block: ${receipt.blockNumber}`);
      
      console.log('\n✅ EHRRegistry contract UNPAUSED successfully!');
    } else {
      console.log('\n✅ Contract is already unpaused - ready to use!');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

checkAndUnpause();
