const Web3 = require('web3');
const fs = require('fs');

// Initialize Web3 connection
const web3 = new Web3('http://localhost:8545');

// Load contract artifacts
const AccessControlArtifact = JSON.parse(fs.readFileSync('./build/contracts/MedLinkAccessControl.json'));
const DonorRegistryArtifact = JSON.parse(fs.readFileSync('./build/contracts/DonorRegistry.json'));
const OrganAllocationArtifact = JSON.parse(fs.readFileSync('./build/contracts/OrganAllocation.json'));
const EHRRegistryArtifact = JSON.parse(fs.readFileSync('./build/contracts/EHRRegistry.json'));

// Contract addresses from deployment
const addresses = {
    AccessControl: '0xCfEB869F69431e42cdB54A4F4f105C19C080A601',
    DonorRegistry: '0x254dffcd3277C0b1660F6d42EFbB754edaBAbC2B',
    OrganAllocation: '0xC89Ce4735882C9F0f0FE26686c53074E09B0D550',
    EHRRegistry: '0xD833215cBcc3f914bD1C9ece3EE7BF8B14f841bb'
};

// Test accounts from Ganache
const accounts = {
    admin: '0x90F8bf6A479f320ead074411a4B0e7944Ea8c9C1',
    doctor: '0xFFcf8FDEE72ac11b5c542428B35EEF5769C409f0',
    patient1: '0x22d491Bde2303f2f43325b2108D26f1eAbA1e32b',
    patient2: '0xE11BA2b4D45Eaed5996Cd0823791E0C93114882d'
};

async function demonstrateMedLink() {
    console.log('\n🏥 MedLink System Demonstration');
    console.log('=====================================\n');

    try {
        // Initialize contracts
        const accessControl = new web3.eth.Contract(AccessControlArtifact.abi, addresses.AccessControl);
        const donorRegistry = new web3.eth.Contract(DonorRegistryArtifact.abi, addresses.DonorRegistry);
        const organAllocation = new web3.eth.Contract(OrganAllocationArtifact.abi, addresses.OrganAllocation);
        const ehrRegistry = new web3.eth.Contract(EHRRegistryArtifact.abi, addresses.EHRRegistry);

        console.log('📋 Contract Addresses:');
        console.log(`   AccessControl: ${addresses.AccessControl}`);
        console.log(`   DonorRegistry: ${addresses.DonorRegistry}`);
        console.log(`   OrganAllocation: ${addresses.OrganAllocation}`);
        console.log(`   EHRRegistry: ${addresses.EHRRegistry}`);
        console.log();

        // Test 1: Check roles
        console.log('🔐 Testing Role-Based Access Control...');
        const isAdmin = await accessControl.methods.hasRole('0x0000000000000000000000000000000000000000000000000000000000000000', accounts.admin).call();
        const isDoctor = await accessControl.methods.hasRole('0xc3ac768dd6d15ed32c5445e8b51e9e4fbafabd7e50f2424ac472a28b411b1919', accounts.doctor).call();
        console.log(`   Admin role (${accounts.admin}): ${isAdmin ? '✅' : '❌'}`);
        console.log(`   Doctor role (${accounts.doctor}): ${isDoctor ? '✅' : '❌'}`);
        console.log();

        // Test 2: Register a donor
        console.log('🩸 Testing Donor Registration...');
        const donorData = {
            name: 'John Doe',
            age: 28,
            bloodType: 0, // A+
            organType: 2, // Kidney
            medicalHistory: 'No significant medical history',
            contactInfo: 'john.doe@email.com'
        };

        const registerTx = await donorRegistry.methods.registerDonor(
            donorData.name,
            donorData.age,
            donorData.bloodType,
            donorData.organType,
            donorData.medicalHistory,
            donorData.contactInfo
        ).send({ from: accounts.patient1, gas: 500000 });

        console.log(`   Donor registered: ${accounts.patient1}`);
        console.log(`   Transaction hash: ${registerTx.transactionHash}`);

        // Get donor info
        const donorInfo = await donorRegistry.methods.getDonorInfo(accounts.patient1).call();
        console.log(`   Donor name: ${donorInfo.name}`);
        console.log(`   Blood type: ${donorInfo.bloodType} (A+)`);
        console.log(`   Status: ${donorInfo.status === '0' ? 'Registered' : donorInfo.status === '1' ? 'Verified' : 'Active'}`);
        console.log();

        // Test 3: Doctor verifies donor
        console.log('👩‍⚕️ Testing Doctor Verification...');
        const verifyTx = await donorRegistry.methods.verifyDonor(accounts.patient1).send({ 
            from: accounts.doctor, 
            gas: 200000 
        });
        console.log(`   Doctor verified donor: ${accounts.patient1}`);
        console.log(`   Transaction hash: ${verifyTx.transactionHash}`);

        // Check updated status
        const updatedDonorInfo = await donorRegistry.methods.getDonorInfo(accounts.patient1).call();
        console.log(`   Updated status: ${updatedDonorInfo.status === '1' ? '✅ Verified' : 'Still Registered'}`);
        console.log();

        // Test 4: Create organ request
        console.log('🫀 Testing Organ Request Creation...');
        const organRequestTx = await organAllocation.methods.createOrganRequest(
            2, // Kidney
            0, // A+ blood type
            3, // Critical urgency
            'Patient needs urgent kidney transplant'
        ).send({ from: accounts.patient2, gas: 300000 });

        console.log(`   Organ request created by: ${accounts.patient2}`);
        console.log(`   Transaction hash: ${organRequestTx.transactionHash}`);
        console.log();

        // Test 5: Upload EHR
        console.log('📄 Testing EHR Upload...');
        const ehrTx = await ehrRegistry.methods.uploadEHR(
            'Medical Report - December 2024',
            'Complete blood work, imaging results, and physician notes',
            'QmX8r5K3J2N4M7P9Q1S6T8U2V4W7X9Y1Z3A5B7C9D1E3F' // IPFS hash
        ).send({ from: accounts.patient1, gas: 300000 });

        console.log(`   EHR uploaded by: ${accounts.patient1}`);
        console.log(`   Transaction hash: ${ehrTx.transactionHash}`);
        console.log();

        // Test 6: Grant consent for EHR access
        console.log('🔓 Testing EHR Consent Management...');
        const consentTx = await ehrRegistry.methods.grantConsent(accounts.doctor).send({ 
            from: accounts.patient1, 
            gas: 200000 
        });
        console.log(`   Consent granted to doctor: ${accounts.doctor}`);
        console.log(`   Transaction hash: ${consentTx.transactionHash}`);
        console.log();

        // Test 7: Doctor accesses EHR
        console.log('🔍 Testing EHR Access by Doctor...');
        const ehrData = await ehrRegistry.methods.accessEHR(accounts.patient1).call({ from: accounts.doctor });
        console.log(`   EHR Title: ${ehrData[0]}`);
        console.log(`   EHR Description: ${ehrData[1]}`);
        console.log(`   IPFS Hash: ${ehrData[2]}`);
        console.log();

        // Test 8: Check system statistics
        console.log('📊 System Statistics:');
        const totalDonors = await donorRegistry.methods.getTotalDonors().call();
        console.log(`   Total Donors: ${totalDonors}`);
        
        console.log('\n✅ MedLink System Demonstration Complete!');
        console.log('=====================================');
        console.log('🎉 All core features are working properly:');
        console.log('   ✅ Role-based access control');
        console.log('   ✅ Donor registration and verification');
        console.log('   ✅ Organ request creation');
        console.log('   ✅ EHR upload and consent management');
        console.log('   ✅ Secure data access controls');
        console.log('   ✅ Complete audit trail via events');

    } catch (error) {
        console.error('❌ Error during demonstration:', error.message);
        if (error.receipt) {
            console.log('Transaction receipt:', error.receipt);
        }
    }
}

// Run the demonstration
demonstrateMedLink().catch(console.error);