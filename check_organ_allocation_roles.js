const OrganAllocation = artifacts.require("OrganAllocation");

module.exports = async function(callback) {
  try {
    const organAllocation = await OrganAllocation.at('0x354B386102C7C1d2fba75396aAE6f209Acb181A3');
    
    console.log('\n📋 Checking roles on OrganAllocation contract itself...');
    console.log('═══════════════════════════════════════════════════════════════');
    
    const PATIENT_ROLE = await organAllocation.PATIENT_ROLE();
    const DOCTOR_ROLE = await organAllocation.DOCTOR_ROLE();
    const ADMIN_ROLE = await organAllocation.DEFAULT_ADMIN_ROLE();
    
    const patientAddr = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    const doctorAddr = '0x3163A00111011af736dC11C253C854BEEd3768ac';
    const adminAddr = '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';
    
    const patientHasRole = await organAllocation.hasRole(PATIENT_ROLE, patientAddr);
    const doctorHasRole = await organAllocation.hasRole(DOCTOR_ROLE, doctorAddr);
    const adminHasRole = await organAllocation.hasRole(ADMIN_ROLE, adminAddr);
    
    console.log(`\n👤 Admin (${adminAddr}):`);
    console.log(`   Has ADMIN_ROLE: ${adminHasRole ? '✅ YES' : '❌ NO'}`);
    
    console.log(`\n🏥 Patient (${patientAddr}):`);
    console.log(`   Has PATIENT_ROLE: ${patientHasRole ? '✅ YES' : '❌ NO'}`);
    
    console.log(`\n⚕️  Doctor (${doctorAddr}):`);
    console.log(`   Has DOCTOR_ROLE: ${doctorHasRole ? '✅ YES' : '❌ NO'}`);
    
    if (!patientHasRole) {
      console.log('\n⚠️  PROBLEM FOUND: Patient does not have PATIENT_ROLE on OrganAllocation!');
      console.log('   This is why organ requests are failing.');
      console.log('\n💡 SOLUTION: Grant PATIENT_ROLE to patient on OrganAllocation contract.');
    }
    
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    
    callback();
  } catch (error) {
    console.error('Error:', error);
    callback(error);
  }
};
