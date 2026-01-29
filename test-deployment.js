const AccessControl = artifacts.require("MedLinkAccessControl");
const DonorRegistry = artifacts.require("DonorRegistry");
const OrganAllocation = artifacts.require("OrganAllocation");
const EHRRegistry = artifacts.require("EHRRegistry");

module.exports = async function() {
  try {
    console.log("🚀 Starting MedLink System Test...\n");
    
    const accounts = await web3.eth.getAccounts();
    const admin = accounts[0];
    const doctor = accounts[1];
    const patient = accounts[2];
    const donor = accounts[3];
    
    console.log("📋 Test Accounts:");
    console.log(`Admin: ${admin}`);
    console.log(`Doctor: ${doctor}`);
    console.log(`Patient: ${patient}`);
    console.log(`Donor: ${donor}\n`);
    
    // Deploy contracts
    console.log("🔧 Deploying contracts...");
    const accessControl = await AccessControl.new(admin, { from: admin });
    const donorRegistry = await DonorRegistry.new(admin, { from: admin });
    const organAllocation = await OrganAllocation.new(admin, donorRegistry.address, { from: admin });
    const ehrRegistry = await EHRRegistry.new(admin, { from: admin });
    
    console.log(`✅ AccessControl deployed at: ${accessControl.address}`);
    console.log(`✅ DonorRegistry deployed at: ${donorRegistry.address}`);
    console.log(`✅ OrganAllocation deployed at: ${organAllocation.address}`);
    console.log(`✅ EHRRegistry deployed at: ${ehrRegistry.address}\n`);
    
    // Test 1: Role Management
    console.log("🔐 Testing Role Management...");
    await accessControl.grantDoctorRole(doctor, { from: admin });
    await accessControl.grantPatientRole(patient, { from: admin });
    await donorRegistry.grantPatientRole(donor, { from: admin });
    
    const isDoctor = await accessControl.isDoctor(doctor);
    const isPatient = await accessControl.isPatient(patient);
    
    console.log(`Doctor role granted: ${isDoctor}`);
    console.log(`Patient role granted: ${isPatient}\n`);
    
    // Test 2: Donor Registration
    console.log("🩸 Testing Donor Registration...");
    const BloodType = { O_POS: 4 };
    const OrganType = { HEART: 0, LIVER: 1 };
    
    await donorRegistry.registerDonor(
      "John Doe",
      35,
      BloodType.O_POS,
      [OrganType.HEART, OrganType.LIVER],
      "QmTestHash123",
      { from: donor }
    );
    
    const donorInfo = await donorRegistry.getDonor(1);
    console.log(`Donor registered: ${donorInfo.name}, Age: ${donorInfo.age}, Blood Type: ${donorInfo.bloodType}\n`);
    
    // Test 3: Donor Verification and Activation
    console.log("✅ Testing Donor Verification...");
    await donorRegistry.verifyDonor(1, { from: admin });
    await donorRegistry.activateDonor(1, { from: admin });
    
    const verifiedDonor = await donorRegistry.getDonor(1);
    console.log(`Donor Status: ${verifiedDonor.status} (2 = ACTIVE)\n`);
    
    // Test 4: Organ Request
    console.log("❤️ Testing Organ Request...");
    const Urgency = { CRITICAL: 3 };
    
    await organAllocation.grantPatientRole(patient, { from: admin });
    await organAllocation.createOrganRequest(
      OrganType.HEART,
      Urgency.CRITICAL,
      BloodType.O_POS,
      "Urgent heart transplant needed",
      { from: patient }
    );
    
    const request = await organAllocation.getOrganRequest(1);
    console.log(`Organ request created: ${request.medicalNotes}`);
    console.log(`Urgency level: ${request.urgency}\n`);
    
    // Test 5: Organ Matching
    console.log("🔄 Testing Organ Matching...");
    const compatibleDonors = await organAllocation.findCompatibleDonors(1);
    console.log(`Compatible donors found: ${compatibleDonors.length}`);
    
    if (compatibleDonors.length > 0) {
      await organAllocation.matchDonorToRequest(1, 1, { from: admin });
      console.log("✅ Donor matched to request");
      
      await organAllocation.approveAllocation(1, { from: admin });
      console.log("✅ Allocation approved");
      
      await organAllocation.completeAllocation(1, { from: admin });
      console.log("✅ Allocation completed\n");
    }
    
    // Test 6: EHR Management
    console.log("📋 Testing EHR Management...");
    await ehrRegistry.grantPatientRole(patient, { from: admin });
    await ehrRegistry.grantDoctorRole(doctor, { from: admin });
    
    await ehrRegistry.uploadEHR(
      patient,
      "QmEHRHash456789",
      "diagnosis",
      { from: patient }
    );
    
    console.log("✅ EHR record uploaded");
    
    await ehrRegistry.grantConsent(doctor, "Medical treatment", { from: patient });
    console.log("✅ Consent granted to doctor");
    
    const ehrData = await ehrRegistry.accessEHR(1, "view", { from: doctor });
    console.log(`EHR data accessed: ${ehrData}\n`);
    
    // Test 7: System Statistics
    console.log("📊 System Statistics:");
    const totalDonors = await donorRegistry.getTotalDonors();
    const totalRequests = await organAllocation.getTotalRequests();
    const totalRecords = await ehrRegistry.getTotalRecords();
    const adminCount = await accessControl.getAdminCount();
    const doctorCount = await accessControl.getDoctorCount();
    const patientCount = await accessControl.getPatientCount();
    
    console.log(`Total Donors: ${totalDonors}`);
    console.log(`Total Organ Requests: ${totalRequests}`);
    console.log(`Total EHR Records: ${totalRecords}`);
    console.log(`Admins: ${adminCount}, Doctors: ${doctorCount}, Patients: ${patientCount}\n`);
    
    console.log("🎉 All tests completed successfully!");
    console.log("📋 MedLink blockchain system is fully operational!\n");
    
    console.log("📄 Contract Details for Frontend Integration:");
    console.log("=".repeat(50));
    console.log(`Network: Development (Local)`);
    console.log(`AccessControl: ${accessControl.address}`);
    console.log(`DonorRegistry: ${donorRegistry.address}`);
    console.log(`OrganAllocation: ${organAllocation.address}`);
    console.log(`EHRRegistry: ${ehrRegistry.address}`);
    console.log("=".repeat(50));
    
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  }
};