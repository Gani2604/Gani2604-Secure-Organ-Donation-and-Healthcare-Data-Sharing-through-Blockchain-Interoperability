/**
 * Test Account Mapping with Frontend
 */

const { ethers } = require('ethers');

async function testAccountMapping() {
  try {
    console.log('🧪 Testing Ganache Account Mapping...');
    
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    
    // Get accounts
    const accounts = await provider.listAccounts();
    console.log('\n📋 Ganache Accounts:');
    
    // Define role mapping (as per user request)
    const roleMapping = {
      doctor: { account: accounts[0], role: 'Doctor' },
      patient: { account: accounts[1], role: 'Patient' }, 
      admin: { account: accounts[2], role: 'Admin' }
    };
    
    console.log('1. Doctor Account:', roleMapping.doctor.account);
    console.log('2. Patient Account:', roleMapping.patient.account);
    console.log('3. Admin Account:', roleMapping.admin.account);
    
    // Test balance for each account
    console.log('\n💰 Account Balances:');
    for (const [key, info] of Object.entries(roleMapping)) {
      const balance = await provider.getBalance(info.account);
      console.log(`${info.role}: ${ethers.utils.formatEther(balance)} ETH`);
    }
    
    // Test transaction between accounts
    console.log('\n🔄 Testing Transaction (Patient -> Doctor):');
    const patientSigner = provider.getSigner(1); // Patient account
    const doctorAddress = roleMapping.doctor.account;
    
    const tx = await patientSigner.sendTransaction({
      to: doctorAddress,
      value: ethers.utils.parseEther('0.01'), // Send 0.01 ETH
      data: ethers.utils.hexlify(ethers.utils.toUtf8Bytes('TEST_PATIENT_RECORD_CREATION'))
    });
    
    console.log('🔗 Transaction hash:', tx.hash);
    
    const receipt = await tx.wait();
    console.log('✅ Transaction confirmed in block:', receipt.blockNumber);
    
    // Verify updated balances
    console.log('\n💰 Updated Account Balances:');
    for (const [key, info] of Object.entries(roleMapping)) {
      const balance = await provider.getBalance(info.account);
      console.log(`${info.role}: ${ethers.utils.formatEther(balance)} ETH`);
    }
    
    // Output mapping for frontend
    const frontendMapping = {
      doctor: roleMapping.doctor.account,
      patient: roleMapping.patient.account,
      admin: roleMapping.admin.account
    };
    
    console.log('\n📝 Frontend Account Mapping:');
    console.log(JSON.stringify(frontendMapping, null, 2));
    
    console.log('\n✅ Account mapping test completed successfully!');
    console.log('🔗 Accounts are ready for MetaMask role switching');
    
    return frontendMapping;
    
  } catch (error) {
    console.error('❌ Account mapping test failed:', error.message);
    throw error;
  }
}

if (require.main === module) {
  testAccountMapping()
    .then(() => {
      console.log('\n🎉 All account mappings verified!');
    })
    .catch((error) => {
      console.error('💥 Test failed:', error);
      process.exit(1);
    });
}

module.exports = { testAccountMapping };