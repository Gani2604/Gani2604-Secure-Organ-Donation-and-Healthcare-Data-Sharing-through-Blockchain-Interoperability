const MedLinkAccessControl = artifacts.require("MedLinkAccessControl");

module.exports = async function(callback) {
  try {
    const accessControl = await MedLinkAccessControl.at('0x8d95AD164Cd987c5A3F617a08Fe2b420146e7337');
    
    const PATIENT_ROLE = await accessControl.PATIENT_ROLE();
    const DOCTOR_ROLE = await accessControl.DOCTOR_ROLE();
    const ADMIN_ROLE = await accessControl.DEFAULT_ADMIN_ROLE();
    
    const patientAddr = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    const doctorAddr = '0x3163A00111011af736dC11C253C854BEEd3768ac';
    const adminAddr = '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';
    
    console.log('\n📋 Role Verification for AccessControl at 0x8d95AD164Cd987c5A3F617a08Fe2b420146e7337:');
    console.log('═══════════════════════════════════════════════════════════════');
    
    const patientHasRole = await accessControl.hasRole(PATIENT_ROLE, patientAddr);
    const doctorHasRole = await accessControl.hasRole(DOCTOR_ROLE, doctorAddr);
    const adminHasRole = await accessControl.hasRole(ADMIN_ROLE, adminAddr);
    
    console.log(`\n👤 Admin (${adminAddr}):`);
    console.log(`   Has ADMIN_ROLE: ${adminHasRole ? '✅ YES' : '❌ NO'}`);
    
    console.log(`\n🏥 Patient (${patientAddr}):`);
    console.log(`   Has PATIENT_ROLE: ${patientHasRole ? '✅ YES' : '❌ NO'}`);
    
    console.log(`\n⚕️  Doctor (${doctorAddr}):`);
    console.log(`   Has DOCTOR_ROLE: ${doctorHasRole ? '✅ YES' : '❌ NO'}`);
    
    console.log('\n═══════════════════════════════════════════════════════════════\n');
    
    callback();
  } catch (error) {
    console.error('Error:', error);
    callback(error);
  }
};
