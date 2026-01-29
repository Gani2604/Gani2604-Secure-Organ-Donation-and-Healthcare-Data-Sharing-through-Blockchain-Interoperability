const ethers = require('ethers');
const fs = require('fs');
const path = require('path');

async function initializeRoles() {
  try {
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    
    // Get all accounts from Ganache
    const accounts = await provider.listAccounts();
    console.log('Available accounts:', accounts);
    
    // Load AccessControl ABI
    const accessControlABI = JSON.parse(
      fs.readFileSync(path.join(__dirname, 'build', 'contracts', 'AccessControl.json'), 'utf8')
    ).abi;
    
    // Use first account (which deployed the contracts)
    const deployerPrivateKey = '0x32dafbb4682f7c0f74d00e765279fc0b3cb84e41a4c973e50f8f0fc4c10bc824'; // Account 0
    const deployerWallet = new ethers.Wallet(deployerPrivateKey, provider);
    
    console.log('\nDeployer address:', deployerWallet.address);
    
    // AccessControl contract
    const accessControlAddress = '0x32c5C1Dd6dFd0C28dFd8517b5EF3C1eD4EAb8725';
    const accessControl = new ethers.Contract(accessControlAddress, accessControlABI, deployerWallet);
    
    // Role hashes
    const ADMIN_ROLE = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('ADMIN_ROLE'));
    const PATIENT_ROLE = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('PATIENT_ROLE'));
    const DOCTOR_ROLE = ethers.utils.keccak256(ethers.utils.toUtf8Bytes('DOCTOR_ROLE'));
    
    // Account addresses
    const adminAddress = '0x31f29a8490C37b3AB3831a9CE8c8964482D79668';   // Account 9
    const patientAddress = '0xE72D820147576dBD3C4E5b806e4195654C4557dA'; // Account 7
    const doctorAddress = '0x3163A00111011af736dC11C253C854BEEd3768ac';  // Account 8
    
    // Check if deployer has admin role
    const deployerHasAdmin = await accessControl.hasRole(ADMIN_ROLE, deployerWallet.address);
    console.log(`\nDeployer has ADMIN_ROLE: ${deployerHasAdmin}`);
    
    // Grant ADMIN_ROLE to admin account
    console.log(`\n1. Granting ADMIN_ROLE to ${adminAddress}...`);
    let tx = await accessControl.grantRole(ADMIN_ROLE, adminAddress);
    await tx.wait();
    console.log('✅ ADMIN_ROLE granted');
    
    // Grant PATIENT_ROLE to patient account
    console.log(`\n2. Granting PATIENT_ROLE to ${patientAddress}...`);
    tx = await accessControl.grantRole(PATIENT_ROLE, patientAddress);
    await tx.wait();
    console.log('✅ PATIENT_ROLE granted');
    
    // Grant DOCTOR_ROLE to doctor account
    console.log(`\n3. Granting DOCTOR_ROLE to ${doctorAddress}...`);
    tx = await accessControl.grantRole(DOCTOR_ROLE, doctorAddress);
    await tx.wait();
    console.log('✅ DOCTOR_ROLE granted');
    
    // Verify all roles
    console.log('\n--- Role Verification ---');
    console.log(`Admin has ADMIN_ROLE: ${await accessControl.hasRole(ADMIN_ROLE, adminAddress)}`);
    console.log(`Patient has PATIENT_ROLE: ${await accessControl.hasRole(PATIENT_ROLE, patientAddress)}`);
    console.log(`Doctor has DOCTOR_ROLE: ${await accessControl.hasRole(DOCTOR_ROLE, doctorAddress)}`);
    
    console.log('\n✅ All roles initialized successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.error) {
      console.error('Details:', error.error);
    }
    process.exit(1);
  }
}

initializeRoles();
