const AccessControl = artifacts.require("MedLinkAccessControl");
const DonorRegistry = artifacts.require("DonorRegistry");
const OrganAllocation = artifacts.require("OrganAllocation");
const EHRRegistry = artifacts.require("EHRRegistry");

module.exports = async function(callback) {
  try {
    console.log("=".repeat(60));
    console.log("🔍 VERIFYING MEDLINK CONTRACT DEPLOYMENT");
    console.log("=".repeat(60));

    const accounts = await web3.eth.getAccounts();
    console.log(`Available accounts: ${accounts.length}`);

    // Get deployed contract instances
    const accessControl = await AccessControl.deployed();
    const donorRegistry = await DonorRegistry.deployed();
    const organAllocation = await OrganAllocation.deployed();
    const ehrRegistry = await EHRRegistry.deployed();

    console.log("\n📋 CONTRACT ADDRESSES:");
    console.log(`🔐 MedLinkAccessControl: ${accessControl.address}`);
    console.log(`🩸 DonorRegistry: ${donorRegistry.address}`);
    console.log(`🫀 OrganAllocation: ${organAllocation.address}`);
    console.log(`📄 EHRRegistry: ${ehrRegistry.address}`);

    // Verify contract deployment by checking code
    console.log("\n✅ CONTRACT VERIFICATION:");
    const contracts = [
      { name: "MedLinkAccessControl", instance: accessControl },
      { name: "DonorRegistry", instance: donorRegistry },
      { name: "OrganAllocation", instance: organAllocation },
      { name: "EHRRegistry", instance: ehrRegistry }
    ];

    for (const contract of contracts) {
      const code = await web3.eth.getCode(contract.instance.address);
      const isDeployed = code !== "0x";
      console.log(`   ${contract.name}: ${isDeployed ? "✅ Deployed" : "❌ Not Deployed"}`);
    }

    // Check role assignments
    console.log("\n👥 ROLE ASSIGNMENTS:");
    const admin = accounts[0];
    const doctor = accounts[1];
    const patient = accounts[2];

    try {
      const adminRole = await accessControl.hasAdminRole(admin);
      console.log(`   👑 Admin (${admin}): ${adminRole ? "✅" : "❌"}`);
    } catch (error) {
      console.log(`   👑 Admin role check failed: ${error.message}`);
    }

    if (doctor) {
      try {
        const doctorRole = await accessControl.hasDoctorRole(doctor);
        console.log(`   🩺 Doctor (${doctor}): ${doctorRole ? "✅" : "❌"}`);
      } catch (error) {
        console.log(`   🩺 Doctor role check failed: ${error.message}`);
      }
    }

    if (patient) {
      try {
        const patientRole = await accessControl.hasPatientRole(patient);
        console.log(`   👤 Patient (${patient}): ${patientRole ? "✅" : "❌"}`);
      } catch (error) {
        console.log(`   👤 Patient role check failed: ${error.message}`);
      }
    }

    // Check account balances
    console.log("\n💰 ACCOUNT BALANCES:");
    for (let i = 0; i < Math.min(accounts.length, 5); i++) {
      const balance = await web3.eth.getBalance(accounts[i]);
      const ethBalance = web3.utils.fromWei(balance, 'ether');
      const role = i === 0 ? 'Admin' : i === 1 ? 'Doctor' : i === 2 ? 'Patient' : 'Extra';
      console.log(`   ${role} (${accounts[i]}): ${parseFloat(ethBalance).toFixed(4)} ETH`);
    }

    // Test basic contract functionality
    console.log("\n🧪 BASIC FUNCTIONALITY TESTS:");
    
    // Test 1: Check if contracts can interact with each other
    try {
      const donorRegistryAddress = await organAllocation.donorRegistry();
      const isCorrectAddress = donorRegistryAddress.toLowerCase() === donorRegistry.address.toLowerCase();
      console.log(`   📝 Contract linking: ${isCorrectAddress ? "✅" : "❌"}`);
      if (!isCorrectAddress) {
        console.log(`      Expected: ${donorRegistry.address}`);
        console.log(`      Actual: ${donorRegistryAddress}`);
      }
    } catch (error) {
      console.log(`   📝 Contract linking test failed: ${error.message}`);
    }

    // Test 2: Check contract ownership
    try {
      const owner = await accessControl.owner();
      const isCorrectOwner = owner.toLowerCase() === admin.toLowerCase();
      console.log(`   👑 Contract ownership: ${isCorrectOwner ? "✅" : "❌"}`);
    } catch (error) {
      console.log(`   👑 Ownership test failed: ${error.message}`);
    }

    // Get network information
    console.log("\n🌐 NETWORK INFORMATION:");
    const networkId = await web3.eth.net.getId();
    const blockNumber = await web3.eth.getBlockNumber();
    const gasPrice = await web3.eth.getGasPrice();
    
    console.log(`   Network ID: ${networkId}`);
    console.log(`   Current Block: ${blockNumber}`);
    console.log(`   Gas Price: ${web3.utils.fromWei(gasPrice, 'gwei')} gwei`);

    console.log("\n" + "=".repeat(60));
    console.log("🎉 VERIFICATION COMPLETE");
    console.log("=".repeat(60));

    console.log("\n📋 NEXT STEPS FOR GANACHE VERIFICATION:");
    console.log("1. Open Ganache GUI and check 'Contracts' tab");
    console.log("2. Verify all 5 contracts are listed (including Migrations)");
    console.log("3. Check 'Blocks' tab for deployment transactions");
    console.log("4. Check 'Transactions' tab for gas usage details");
    console.log("5. Verify account balances match the above output");

    console.log("\n🔗 FRONTEND CONFIGURATION:");
    console.log("Copy this to your frontend contract configuration:");
    console.log("```javascript");
    console.log("export const CONTRACT_ADDRESSES = {");
    console.log(`  ACCESS_CONTROL: "${accessControl.address}",`);
    console.log(`  DONOR_REGISTRY: "${donorRegistry.address}",`);
    console.log(`  ORGAN_ALLOCATION: "${organAllocation.address}",`);
    console.log(`  EHR_REGISTRY: "${ehrRegistry.address}"`);
    console.log("};");
    console.log("```");

    callback();
  } catch (error) {
    console.error("\n❌ VERIFICATION FAILED:");
    console.error(error);
    callback(error);
  }
};