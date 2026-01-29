const AccessControl = artifacts.require("MedLinkAccessControl");
const DonorRegistry = artifacts.require("DonorRegistry");
const OrganAllocation = artifacts.require("OrganAllocation");
const EHRRegistry = artifacts.require("EHRRegistry");

module.exports = async function(deployer, network, accounts) {
  console.log("\n🚀 Starting deployment with role initialization...\n");
  
  // Use Admin account for all deployments
  const adminAccount = '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';   // Admin
  const patientAccount = '0xE72D820147576dBD3C4E5b806e4195654C4557dA'; // Patient
  const doctorAccount = '0x3163A00111011af736dC11C253C854BEEd3768ac';  // Doctor
  
  console.log("📋 Account Configuration:");
  console.log("   Deployer (Admin):", adminAccount);
  console.log("   Patient:", patientAccount);
  console.log("   Doctor:", doctorAccount);
  console.log("");
  
  // 1. Deploy AccessControl with admin account as the initial admin
  console.log("1️⃣  Deploying AccessControl contract...");
  await deployer.deploy(AccessControl, adminAccount, { from: adminAccount });
  const accessControl = await AccessControl.deployed();
  console.log("   ✅ AccessControl deployed at:", accessControl.address);
  console.log("");
  
  // 2. Grant roles to respective accounts
  console.log("2️⃣  Initializing roles...");
  
  // Role hashes
  const ADMIN_ROLE = web3.utils.keccak256("ADMIN_ROLE");
  const PATIENT_ROLE = web3.utils.keccak256("PATIENT_ROLE");
  const DOCTOR_ROLE = web3.utils.keccak256("DOCTOR_ROLE");
  
  // Grant PATIENT_ROLE to patient account
  console.log("   • Granting PATIENT_ROLE to", patientAccount);
  await accessControl.grantRole(PATIENT_ROLE, patientAccount, { from: adminAccount });
  console.log("   ✅ PATIENT_ROLE granted");
  
  // Grant DOCTOR_ROLE to doctor account
  console.log("   • Granting DOCTOR_ROLE to", doctorAccount);
  await accessControl.grantRole(DOCTOR_ROLE, doctorAccount, { from: adminAccount });
  console.log("   ✅ DOCTOR_ROLE granted");
  
  console.log("");
  
  // 3. Deploy DonorRegistry
  console.log("3️⃣  Deploying DonorRegistry contract...");
  await deployer.deploy(DonorRegistry, adminAccount, { from: adminAccount });
  const donorRegistry = await DonorRegistry.deployed();
  console.log("   ✅ DonorRegistry deployed at:", donorRegistry.address);
  console.log("");
  
  // 4. Deploy OrganAllocation
  console.log("4️⃣  Deploying OrganAllocation contract...");
  await deployer.deploy(OrganAllocation, adminAccount, donorRegistry.address, { from: adminAccount });
  const organAllocation = await OrganAllocation.deployed();
  console.log("   ✅ OrganAllocation deployed at:", organAllocation.address);
  console.log("");
  
  // 5. Deploy EHRRegistry
  console.log("5️⃣  Deploying EHRRegistry contract...");
  await deployer.deploy(EHRRegistry, adminAccount, { from: adminAccount });
  const ehrRegistry = await EHRRegistry.deployed();
  console.log("   ✅ EHRRegistry deployed at:", ehrRegistry.address);
  console.log("");
  
  // 6. Grant roles on individual contracts
  console.log("6️⃣  Granting roles on individual contracts...");
  
  // Grant roles on DonorRegistry
  console.log("   • Granting roles on DonorRegistry...");
  await donorRegistry.grantRole(PATIENT_ROLE, patientAccount, { from: adminAccount });
  await donorRegistry.grantRole(DOCTOR_ROLE, doctorAccount, { from: adminAccount });
  console.log("   ✅ Roles granted on DonorRegistry");
  
  // Grant roles on OrganAllocation
  console.log("   • Granting roles on OrganAllocation...");
  await organAllocation.grantRole(PATIENT_ROLE, patientAccount, { from: adminAccount });
  await organAllocation.grantRole(DOCTOR_ROLE, doctorAccount, { from: adminAccount });
  console.log("   ✅ Roles granted on OrganAllocation");
  
  // Grant roles on EHRRegistry
  console.log("   • Granting roles on EHRRegistry...");
  await ehrRegistry.grantRole(PATIENT_ROLE, patientAccount, { from: adminAccount });
  await ehrRegistry.grantRole(DOCTOR_ROLE, doctorAccount, { from: adminAccount });
  console.log("   ✅ Roles granted on EHRRegistry");
  console.log("");
  
  // 7. Verify roles on all contracts
  console.log("7️⃣  Verifying roles on all contracts...");
  
  console.log("   AccessControl:");
  const acAdminHasRole = await accessControl.hasRole(ADMIN_ROLE, adminAccount);
  const acPatientHasRole = await accessControl.hasRole(PATIENT_ROLE, patientAccount);
  const acDoctorHasRole = await accessControl.hasRole(DOCTOR_ROLE, doctorAccount);
  console.log("     Admin has ADMIN_ROLE:", acAdminHasRole);
  console.log("     Patient has PATIENT_ROLE:", acPatientHasRole);
  console.log("     Doctor has DOCTOR_ROLE:", acDoctorHasRole);
  
  console.log("   OrganAllocation:");
  const oaAdminHasRole = await organAllocation.hasRole(ADMIN_ROLE, adminAccount);
  const oaPatientHasRole = await organAllocation.hasRole(PATIENT_ROLE, patientAccount);
  const oaDoctorHasRole = await organAllocation.hasRole(DOCTOR_ROLE, doctorAccount);
  console.log("     Admin has ADMIN_ROLE:", oaAdminHasRole);
  console.log("     Patient has PATIENT_ROLE:", oaPatientHasRole);
  console.log("     Doctor has DOCTOR_ROLE:", oaDoctorHasRole);
  console.log("");
  
  // 7. Summary
  console.log("=".repeat(60));
  console.log("📝 DEPLOYMENT SUMMARY");
  console.log("=".repeat(60));
  console.log("AccessControl:", accessControl.address);
  console.log("DonorRegistry:", donorRegistry.address);
  console.log("OrganAllocation:", organAllocation.address);
  console.log("EHRRegistry:", ehrRegistry.address);
  console.log("");
  console.log("⚠️  UPDATE YOUR .env FILE WITH THESE ADDRESSES:");
  console.log("ACCESS_CONTROL_ADDRESS=" + accessControl.address);
  console.log("DONOR_REGISTRY_ADDRESS=" + donorRegistry.address);
  console.log("ORGAN_ALLOCATION_ADDRESS=" + organAllocation.address);
  console.log("EHR_REGISTRY_ADDRESS=" + ehrRegistry.address);
  console.log("=".repeat(60));
  console.log("✅ Deployment completed successfully!\n");
};
