const ethers = require('ethers');
const fs = require('fs');
const path = require('path');

async function grantPatientRole() {
  try {
    // Connect to Ganache (ethers v5 syntax)
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    
    // Load AccessControl ABI
    const accessControlABI = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'build', 'contracts', 'AccessControl.json'), 'utf8')
    ).abi;
    
    // Admin wallet
    const adminPrivateKey = '0xeb3e070683c2bf88afbe9c78b3f8f3206f5130ba529bc25966ccdbbe18cd7536';
    const adminWallet = new ethers.Wallet(adminPrivateKey, provider);
    
    // AccessControl contract
    const accessControlAddress = '0x32c5C1Dd6dFd0C28dFd8517b5EF3C1eD4EAb8725';
    const accessControl = new ethers.Contract(accessControlAddress, accessControlABI, adminWallet);
    
    // Patient address
    const patientAddress = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    
    // PATIENT_ROLE hash (ethers v5 syntax)
    const PATIENT_ROLE = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('PATIENT_ROLE'));
    
    // Check if patient already has the role
    console.log('Checking if patient has PATIENT_ROLE...');
    const hasRole = await accessControl.hasRole(PATIENT_ROLE, patientAddress);
    console.log(`Patient ${patientAddress} has PATIENT_ROLE:`, hasRole);
    
    if (!hasRole) {
      console.log('\nGranting PATIENT_ROLE to patient...');
      const tx = await accessControl.grantRole(PATIENT_ROLE, patientAddress);
      console.log('Transaction sent:', tx.hash);
      
      const receipt = await tx.wait();
      console.log('✅ PATIENT_ROLE granted successfully!');
      console.log('Block number:', receipt.blockNumber);
      console.log('Gas used:', receipt.gasUsed.toString());
    } else {
      console.log('✅ Patient already has PATIENT_ROLE');
    }
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

grantPatientRole();
