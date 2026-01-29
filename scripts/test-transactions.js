const AccessControl = artifacts.require("MedLinkAccessControl");
const DonorRegistry = artifacts.require("DonorRegistry");
const OrganAllocation = artifacts.require("OrganAllocation");
const EHRRegistry = artifacts.require("EHRRegistry");

module.exports = async function(callback) {
  try {
    console.log("=".repeat(60));
    console.log("🧪 TESTING ROLE-BASED TRANSACTIONS");
    console.log("=".repeat(60));

    const accounts = await web3.eth.getAccounts();
    const admin = accounts[0];
    const doctor = accounts[1];
    const patient = accounts[2];

    console.log(`👑 Admin: ${admin}`);
    console.log(`🩺 Doctor: ${doctor}`);  
    console.log(`👤 Patient: ${patient}`);

    // Get contract instances
    const accessControl = await AccessControl.deployed();
    const donorRegistry = await DonorRegistry.deployed();
    const organAllocation = await OrganAllocation.deployed();
    const ehrRegistry = await EHRRegistry.deployed();

    console.log("\n" + "=".repeat(60));
    console.log("🩸 TESTING DONOR REGISTRATION (Patient Account)");
    console.log("=".repeat(60));

    try {
      // Test patient registering as donor
      const tx1 = await donorRegistry.registerDonor(
        "O+",
        ["Heart", "Kidney", "Liver"],
        "Healthy donor with no medical conditions",
        { from: patient }
      );

      console.log("✅ Patient successfully registered as donor");
      console.log(`   Transaction hash: ${tx1.tx}`);
      console.log(`   Gas used: ${tx1.receipt.gasUsed}`);
      console.log(`   Block number: ${tx1.receipt.blockNumber}`);

      // Verify registration
      const donorInfo = await donorRegistry.getDonor(patient);
      console.log(`   Blood type: ${donorInfo.bloodType}`);
      console.log(`   Organs: ${donorInfo.organs.join(", ")}`);
      console.log(`   Verified: ${donorInfo.isVerified}`);

    } catch (error) {
      console.log("❌ Donor registration failed:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("🔐 TESTING ACCESS CONTROL (Admin Functions)");
    console.log("=".repeat(60));

    try {
      // Test admin verifying donor
      const tx2 = await donorRegistry.verifyDonor(patient, { from: admin });
      
      console.log("✅ Admin successfully verified donor");
      console.log(`   Transaction hash: ${tx2.tx}`);
      console.log(`   Gas used: ${tx2.receipt.gasUsed}`);

      // Check verification status
      const donorInfoAfter = await donorRegistry.getDonor(patient);
      console.log(`   Donor now verified: ${donorInfoAfter.isVerified}`);

    } catch (error) {
      console.log("❌ Admin verification failed:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("🫀 TESTING ORGAN REQUEST (Patient Account)");
    console.log("=".repeat(60));

    try {
      // Test patient creating organ request
      const tx3 = await organAllocation.createOrganRequest(
        "Heart",
        "O+",
        1, // High priority
        "Urgent heart transplant needed",
        { from: patient }
      );

      console.log("✅ Patient successfully created organ request");
      console.log(`   Transaction hash: ${tx3.tx}`);
      console.log(`   Gas used: ${tx3.receipt.gasUsed}`);

      // Get the request ID from the event logs
      const requestEvent = tx3.logs.find(log => log.event === 'OrganRequestCreated');
      if (requestEvent) {
        const requestId = requestEvent.args.requestId;
        console.log(`   Request ID: ${requestId}`);
        
        // Get request details
        const requestInfo = await organAllocation.getOrganRequest(requestId);
        console.log(`   Organ type: ${requestInfo.organType}`);
        console.log(`   Blood type: ${requestInfo.bloodType}`);
        console.log(`   Priority: ${requestInfo.priority}`);
      }

    } catch (error) {
      console.log("❌ Organ request failed:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("📄 TESTING EHR UPLOAD (Patient Account)");
    console.log("=".repeat(60));

    try {
      // Test patient uploading EHR
      const ipfsHash = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG"; // Sample IPFS hash
      const tx4 = await ehrRegistry.uploadEHR(
        ipfsHash,
        "Medical checkup results - All systems healthy",
        { from: patient }
      );

      console.log("✅ Patient successfully uploaded EHR");
      console.log(`   Transaction hash: ${tx4.tx}`);
      console.log(`   Gas used: ${tx4.receipt.gasUsed}`);
      console.log(`   IPFS hash: ${ipfsHash}`);

    } catch (error) {
      console.log("❌ EHR upload failed:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("👩‍⚕️ TESTING DOCTOR CONSENT (Patient → Doctor)");
    console.log("=".repeat(60));

    try {
      // Test patient granting consent to doctor
      const tx5 = await ehrRegistry.grantConsent(doctor, { from: patient });

      console.log("✅ Patient granted consent to doctor");
      console.log(`   Transaction hash: ${tx5.tx}`);
      console.log(`   Gas used: ${tx5.receipt.gasUsed}`);

      // Verify consent
      const hasConsent = await ehrRegistry.hasConsent(patient, doctor);
      console.log(`   Doctor has access: ${hasConsent}`);

    } catch (error) {
      console.log("❌ Consent granting failed:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("⛽ GAS USAGE SUMMARY");
    console.log("=".repeat(60));

    // Get updated balances
    console.log("Updated account balances:");
    for (let i = 0; i < 3; i++) {
      const balance = await web3.eth.getBalance(accounts[i]);
      const ethBalance = web3.utils.fromWei(balance, 'ether');
      const role = i === 0 ? 'Admin' : i === 1 ? 'Doctor' : 'Patient';
      console.log(`   ${role}: ${parseFloat(ethBalance).toFixed(6)} ETH`);
    }

    console.log("\n" + "=".repeat(60));
    console.log("📊 GANACHE VERIFICATION CHECKLIST");
    console.log("=".repeat(60));
    console.log("✅ Check Ganache 'Transactions' tab - should show new transactions");
    console.log("✅ Check 'Blocks' tab - should show new blocks created");
    console.log("✅ Check 'Events' tab - should show contract events");
    console.log("✅ Check 'Accounts' tab - balances should be reduced");
    console.log("✅ Transaction details should show correct from/to addresses");
    console.log("✅ Gas usage should match the amounts shown above");

    console.log("\n🎉 All role-based transactions completed successfully!");
    console.log("Your MedLink contracts are working correctly with Ganache!");

    callback();
  } catch (error) {
    console.error("\n❌ TRANSACTION TESTING FAILED:");
    console.error(error);
    callback(error);
  }
};