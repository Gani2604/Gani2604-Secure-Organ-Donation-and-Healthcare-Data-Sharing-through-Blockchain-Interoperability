const OrganAllocation = artifacts.require("OrganAllocation");
const MedLinkAccessControl = artifacts.require("MedLinkAccessControl");

module.exports = async function(callback) {
  try {
    const organAllocation = await OrganAllocation.at('0x354B386102C7C1d2fba75396aAE6f209Acb181A3');
    
    console.log('\n🔍 Checking OrganAllocation configuration...');
    console.log('═══════════════════════════════════════════════════════════════');
    
    // Get the accessControl address from OrganAllocation
    const accessControlAddr = await organAllocation.accessControl();
    console.log(`\n📍 OrganAllocation uses AccessControl at: ${accessControlAddr}`);
    console.log(`📍 We updated backend to use: 0x8d95AD164Cd987c5A3F617a08Fe2b420146e7337`);
    
    if (accessControlAddr.toLowerCase() === '0x8d95AD164Cd987c5A3F617a08Fe2b420146e7337'.toLowerCase()) {
      console.log('\n✅ Addresses MATCH - Good!');
    } else {
      console.log('\n❌ Addresses DO NOT MATCH - This is the problem!');
      console.log('\nChecking roles on the AccessControl that OrganAllocation is actually using...');
      
      const ac = await MedLinkAccessControl.at(accessControlAddr);
      const PATIENT_ROLE = await ac.PATIENT_ROLE();
      const patientAddr = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
      const hasRole = await ac.hasRole(PATIENT_ROLE, patientAddr);
      
      console.log(`\n👤 Patient (${patientAddr}):`);
      console.log(`   Has PATIENT_ROLE on ${accessControlAddr}: ${hasRole ? '✅ YES' : '❌ NO'}`);
    }
    
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    
    callback();
  } catch (error) {
    console.error('Error:', error);
    callback(error);
  }
};
