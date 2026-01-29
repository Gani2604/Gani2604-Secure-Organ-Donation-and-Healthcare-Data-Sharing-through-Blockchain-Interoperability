const EHRRegistry = artifacts.require("EHRRegistry");

module.exports = async function (callback) {
  try {
    console.log("== Granting roles on EHRRegistry ==");

    const ehrRegistryAddress = process.env.EHR_REGISTRY_ADDRESS || (await EHRRegistry.deployed()).address;
    const ehrRegistry = await EHRRegistry.at(ehrRegistryAddress);

  const accounts = await web3.eth.getAccounts();

  // Use known addresses to avoid mismatches from Ganache account ordering
  const admin = process.env.ADMIN_ADDRESS || '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';
  const patient = process.env.PATIENT_ADDRESS || '0xE72D820147576dBD3C4E5b806e4195654C4557dA';
  const doctor = process.env.DOCTOR_ADDRESS || '0x3163A00111011af736dC11C253C854BEEd3768ac';

    const PATIENT_ROLE = await ehrRegistry.PATIENT_ROLE();
    const DOCTOR_ROLE = await ehrRegistry.DOCTOR_ROLE();
    const ADMIN_ROLE = await ehrRegistry.DEFAULT_ADMIN_ROLE();

    const hasAdmin = await ehrRegistry.hasRole(ADMIN_ROLE, admin);
    const hasPatient = await ehrRegistry.hasRole(PATIENT_ROLE, patient);
    const hasDoctor = await ehrRegistry.hasRole(DOCTOR_ROLE, doctor);

  console.log("Admin Address:", admin);
  console.log("Patient Address:", patient);
  console.log("Doctor Address:", doctor);
  console.log("Before -> Admin:", hasAdmin, "Patient:", hasPatient, "Doctor:", hasDoctor);

    if (!hasPatient) {
      const tx1 = await ehrRegistry.grantRole(PATIENT_ROLE, patient, { from: admin });
      console.log("Granted PATIENT_ROLE to", patient, "tx:", tx1.tx);
    }

    if (!hasDoctor) {
      const tx2 = await ehrRegistry.grantRole(DOCTOR_ROLE, doctor, { from: admin });
      console.log("Granted DOCTOR_ROLE to", doctor, "tx:", tx2.tx);
    }

    const afterHasAdmin = await ehrRegistry.hasRole(ADMIN_ROLE, admin);
    const afterHasPatient = await ehrRegistry.hasRole(PATIENT_ROLE, patient);
    const afterHasDoctor = await ehrRegistry.hasRole(DOCTOR_ROLE, doctor);

    console.log("After  -> Admin:", afterHasAdmin, "Patient:", afterHasPatient, "Doctor:", afterHasDoctor);

    callback();
  } catch (err) {
    console.error("Error granting roles on EHRRegistry:", err);
    callback(err);
  }
};