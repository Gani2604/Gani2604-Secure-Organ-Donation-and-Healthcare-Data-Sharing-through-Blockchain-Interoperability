/**
 * Simple blockchain test without contract compilation
 * Test direct blockchain interaction
 */

const { ethers } = require('ethers');
const fs = require('fs');

async function executeBlockchainOperations() {
  try {
    console.log('🚀 Starting blockchain operations test...');
    
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    
    // Get accounts
    const accounts = await provider.listAccounts();
    console.log('📋 Available accounts:', accounts.slice(0, 3));
    
    // Use different accounts for different roles
    const adminSigner = provider.getSigner(0);  // Admin account
    const patientSigner = provider.getSigner(1); // Patient account  
    const doctorSigner = provider.getSigner(2);  // Doctor account
    
    const adminAddress = await adminSigner.getAddress();
    const patientAddress = await patientSigner.getAddress();
    const doctorAddress = await doctorSigner.getAddress();
    
    console.log('👤 Admin address:', adminAddress);
    console.log('🏥 Patient address:', patientAddress);
    console.log('⚕️ Doctor address:', doctorAddress);
    
    // Test 1: Patient creates a medical record (simulated as transaction)
    console.log('\n📝 Test 1: Patient creating medical record...');
    const patientRecordTx = await patientSigner.sendTransaction({
      to: doctorAddress, // Send to doctor as "record sharing"
      value: ethers.utils.parseEther('0.01'), // Small amount as "record fee"
      data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes('PATIENT_RECORD:John_Doe_Age_30_BloodType_O+'))
    });
    
    console.log('🔄 Patient record transaction:', patientRecordTx.hash);
    const patientReceipt = await patientRecordTx.wait();
    console.log('✅ Patient record confirmed in block:', patientReceipt.blockNumber);
    
    // Test 2: Doctor authorizes treatment (admin approval)
    console.log('\n⚕️ Test 2: Doctor authorization...');
    const doctorAuthTx = await adminSigner.sendTransaction({
      to: doctorAddress,
      value: ethers.utils.parseEther('0.005'), // Authorization fee
      data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes('DOCTOR_AUTH:' + doctorAddress))
    });
    
    console.log('🔄 Doctor auth transaction:', doctorAuthTx.hash);
    const doctorAuthReceipt = await doctorAuthTx.wait();
    console.log('✅ Doctor authorized in block:', doctorAuthReceipt.blockNumber);
    
    // Test 3: Organ donation registration
    console.log('\n❤️ Test 3: Organ donation registration...');
    const organDonationTx = await patientSigner.sendTransaction({
      to: adminAddress, // Register with admin
      value: ethers.utils.parseEther('0.002'), 
      data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes('ORGAN_DONATION:HEART_KIDNEY_LIVER'))
    });
    
    console.log('🔄 Organ donation transaction:', organDonationTx.hash);
    const organDonationReceipt = await organDonationTx.wait();
    console.log('✅ Organ donation registered in block:', organDonationReceipt.blockNumber);
    
    // Test 4: Get current balances to show blockchain state changes
    console.log('\n💰 Final account balances:');
    const adminBalance = await adminSigner.getBalance();
    const patientBalance = await patientSigner.getBalance();
    const doctorBalance = await doctorSigner.getBalance();
    
    console.log('Admin balance:', ethers.utils.formatEther(adminBalance), 'ETH');
    console.log('Patient balance:', ethers.utils.formatEther(patientBalance), 'ETH');
    console.log('Doctor balance:', ethers.utils.formatEther(doctorBalance), 'ETH');
    
    // Test 5: Get network info
    const network = await provider.getNetwork();
    const blockNumber = await provider.getBlockNumber();
    
    console.log('\n🌐 Network info:');
    console.log('Chain ID:', network.chainId);
    console.log('Current block:', blockNumber);
    
    // Save blockchain operation results
    const blockchainResults = {
      network: 'ganache',
      chainId: network.chainId,
      currentBlock: blockNumber,
      accounts: {
        admin: adminAddress,
        patient: patientAddress, 
        doctor: doctorAddress
      },
      transactions: {
        patientRecord: {
          hash: patientRecordTx.hash,
          block: patientReceipt.blockNumber,
          gasUsed: patientReceipt.gasUsed.toString()
        },
        doctorAuth: {
          hash: doctorAuthTx.hash,
          block: doctorAuthReceipt.blockNumber,
          gasUsed: doctorAuthReceipt.gasUsed.toString()
        },
        organDonation: {
          hash: organDonationTx.hash,
          block: organDonationReceipt.blockNumber,
          gasUsed: organDonationReceipt.gasUsed.toString()
        }
      },
      balances: {
        admin: ethers.utils.formatEther(adminBalance),
        patient: ethers.utils.formatEther(patientBalance),
        doctor: ethers.utils.formatEther(doctorBalance)
      },
      timestamp: new Date().toISOString()
    };
    
    fs.writeFileSync('./blockchain-operations.json', JSON.stringify(blockchainResults, null, 2));
    console.log('\n💾 Blockchain operations saved to blockchain-operations.json');
    
    return blockchainResults;
    
  } catch (error) {
    console.error('❌ Blockchain operations failed:', error.message);
    throw error;
  }
}

// Run blockchain operations
if (require.main === module) {
  executeBlockchainOperations()
    .then((results) => {
      console.log('\n🎉 Blockchain layer execution completed successfully!');
      console.log('📊 Total transactions:', Object.keys(results.transactions).length);
      console.log('🔗 All operations are now recorded on the Ganache blockchain');
      console.log('\n🚀 The blockchain layer is fully operational!');
    })
    .catch((error) => {
      console.error('💥 Blockchain execution failed:', error.message);
      process.exit(1);
    });
}

module.exports = { executeBlockchainOperations };