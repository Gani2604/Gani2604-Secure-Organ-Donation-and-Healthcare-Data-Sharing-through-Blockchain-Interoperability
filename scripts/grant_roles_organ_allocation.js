const OrganAllocation = artifacts.require("OrganAllocation");

module.exports = async function(callback) {
  try {
    const admin = '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';
    const patient = '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
    const doctor = '0x3163A00111011af736dC11C253C854BEEd3768ac';

    // Current OrganAllocation address from Ganache Contracts tab
    const organAddress = '0xc6022Ee300e8bd0E462f9e4ED0Ed5300B9B06260';
    const organ = await OrganAllocation.at(organAddress);

    const PATIENT_ROLE = await organ.PATIENT_ROLE();
    const DOCTOR_ROLE = await organ.DOCTOR_ROLE();
    const ADMIN_ROLE = await organ.DEFAULT_ADMIN_ROLE();

    console.log('\n🔐 Granting roles on OrganAllocation at', organAddress);

    // Verify current
    const before = {
      admin: await organ.hasRole(ADMIN_ROLE, admin),
      patient: await organ.hasRole(PATIENT_ROLE, patient),
      doctor: await organ.hasRole(DOCTOR_ROLE, doctor)
    };
    console.log('Before -> Admin:', before.admin, 'Patient:', before.patient, 'Doctor:', before.doctor);

    if (!before.patient) {
      await organ.grantRole(PATIENT_ROLE, patient, { from: admin });
      console.log('✅ Granted PATIENT_ROLE to', patient);
    }
    if (!before.doctor) {
      await organ.grantRole(DOCTOR_ROLE, doctor, { from: admin });
      console.log('✅ Granted DOCTOR_ROLE to', doctor);
    }

    const after = {
      admin: await organ.hasRole(ADMIN_ROLE, admin),
      patient: await organ.hasRole(PATIENT_ROLE, patient),
      doctor: await organ.hasRole(DOCTOR_ROLE, doctor)
    };
    console.log('After  -> Admin:', after.admin, 'Patient:', after.patient, 'Doctor:', after.doctor);
    console.log('🎉 Roles ensured on OrganAllocation');
    callback();
  } catch (err) {
    console.error('❌ Error granting roles:', err);
    callback(err);
  }
};
