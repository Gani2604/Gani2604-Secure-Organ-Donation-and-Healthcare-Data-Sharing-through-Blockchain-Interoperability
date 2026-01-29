const DonorRegistry = artifacts.require("DonorRegistry");

module.exports = async function(callback) {
  try {
    const donorRegistry = await DonorRegistry.at('0xc25aa594f6C178b57e44eE87A860903212F664A4');
    
    const patientAddr = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    
    console.log('\n🔍 Checking donor registration status...');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log(`Patient Address: ${patientAddr}`);
    console.log(`DonorRegistry: 0xc25aa594f6C178b57e44eE87A860903212F664A4`);
    
    // Get total donor count
    const totalDonors = await donorRegistry.getTotalDonors();
    console.log(`\n📊 Total Donors Registered: ${totalDonors.toString()}`);
    
    // Check if patient is already registered
    const donorId = await donorRegistry.addressToDonorId(patientAddr);
    console.log(`\n👤 Patient Donor ID: ${donorId.toString()}`);
    
    if (donorId.toNumber() > 0) {
      console.log('\n✅ Patient IS already registered as a donor!');
      console.log('   This is why new registrations are failing.');
      
      // Get donor details
      try {
        const donor = await donorRegistry.getDonorInfo(patientAddr);
        console.log('\n📋 Donor Details:');
        console.log(`   ID: ${donor.id.toString()}`);
        console.log(`   Name: ${donor.name}`);
        console.log(`   Age: ${donor.age.toString()}`);
        console.log(`   Blood Type: ${donor.bloodType.toString()}`);
        console.log(`   Status: ${donor.status.toString()}`);
        console.log(`   Organs: ${donor.organs.length} organ(s)`);
      } catch (err) {
        console.log('   Unable to fetch detailed donor info');
      }
    } else {
      console.log('\n❌ Patient is NOT registered as a donor');
      console.log('   Registration should work.');
    }
    
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    
    callback();
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    callback(error);
  }
};
