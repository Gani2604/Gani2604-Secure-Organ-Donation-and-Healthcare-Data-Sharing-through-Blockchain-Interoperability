/**
 * Deploy MedLink Contract to Ganache
 */

const { ethers } = require('ethers');
const solc = require('solc');
const fs = require('fs');
const path = require('path');

async function deployMedLinkContract() {
  try {
    console.log('🚀 Starting MedLink contract deployment to Ganache...');
    
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    const signer = provider.getSigner(0); // Use first account as deployer
    const deployerAddress = await signer.getAddress();
    
    console.log('👤 Deployer address:', deployerAddress);
    
    // Read contract source
    const contractPath = path.join(__dirname, '../src/contracts/MedLinkTest.sol');
    const contractSource = fs.readFileSync(contractPath, 'utf8');
    
    console.log('📝 Contract source loaded');
    
    // Compile contract
    const input = {
      language: 'Solidity',
      sources: {
        'MedLink.sol': {
          content: contractSource,
        },
      },
      settings: {
        outputSelection: {
          '*': {
            '*': ['abi', 'evm.bytecode'],
          },
        },
        optimizer: {
          enabled: true,
          runs: 200
        }
      },
    };

    console.log('🔨 Compiling contract...');
    const compiled = JSON.parse(solc.compile(JSON.stringify(input)));
    
    if (compiled.errors) {
      compiled.errors.forEach(error => {
        if (error.severity === 'error') {
          console.error('❌ Compilation error:', error.message);
          throw new Error('Contract compilation failed');
        } else {
          console.warn('⚠️ Warning:', error.message);
        }
      });
    }

    const contract = compiled.contracts['MedLink.sol']['MedLink'];
    const abi = contract.abi;
    const bytecode = contract.evm.bytecode.object;
    
    console.log('✅ Contract compiled successfully');
    console.log('📄 ABI functions:', abi.filter(item => item.type === 'function').length);
    
    // Deploy contract
    const contractFactory = new ethers.ContractFactory(abi, bytecode, signer);
    
    console.log('📤 Deploying contract to Ganache...');
    const deployedContract = await contractFactory.deploy();
    
    console.log('⏳ Waiting for deployment confirmation...');
    await deployedContract.deployed();
    
    console.log('🎉 Contract deployed successfully!');
    console.log('📍 Contract address:', deployedContract.address);
    console.log('🔗 Transaction hash:', deployedContract.deployTransaction.hash);
    
    // Test contract functionality
    console.log('\n🧪 Testing contract functionality...');
    
    // Test 1: Create a patient record
    console.log('👤 Creating test patient record...');
    const createTx = await deployedContract.createPatientRecord('John Doe', 30, 'O+');
    const createReceipt = await createTx.wait();
    console.log('✅ Patient record created in block:', createReceipt.blockNumber);
    
    // Test 2: Get the patient record
    console.log('📖 Fetching patient record...');
    const patientRecord = await deployedContract.getPatientRecord(1);
    console.log('👤 Patient details:', {
      id: patientRecord.id.toString(),
      name: patientRecord.name,
      age: patientRecord.age.toString(),
      bloodType: patientRecord.bloodType,
      address: patientRecord.patientAddress
    });
    
    // Test 3: Register organ donation
    console.log('❤️ Registering organ donation...');
    const donationTx = await deployedContract.registerOrganDonation('Heart', 'Healthy donor');
    const donationReceipt = await donationTx.wait();
    console.log('✅ Organ donation registered in block:', donationReceipt.blockNumber);
    
    // Test 4: Get contract stats
    const totalPatients = await deployedContract.getTotalPatients();
    const totalDonations = await deployedContract.getTotalDonations();
    console.log('📊 Contract stats:');
    console.log('   Total patients:', totalPatients.toString());
    console.log('   Total donations:', totalDonations.toString());
    
    // Save deployment info for frontend
    const deploymentInfo = {
      network: 'ganache',
      chainId: 1337,
      contractAddress: deployedContract.address,
      deployerAddress: deployerAddress,
      deploymentTxHash: deployedContract.deployTransaction.hash,
      abi: abi,
      accounts: {
        doctor: '0x3163A00111011af736dC11C253C854BEEd3768ac',
        patient: '0xE72D820147576dBD3C4E5b806e4195654C4557dA', 
        admin: '0x31f29a8490C37b3AB3831a9CE8c8964482D79668'
      },
      testResults: {
        patientRecordTx: createTx.hash,
        donationTx: donationTx.hash,
        totalPatients: totalPatients.toString(),
        totalDonations: totalDonations.toString()
      },
      timestamp: new Date().toISOString()
    };
    
    // Save to file
    fs.writeFileSync('./medlink-deployment.json', JSON.stringify(deploymentInfo, null, 2));
    console.log('\n💾 Deployment info saved to medlink-deployment.json');
    
    return deploymentInfo;
    
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    throw error;
  }
}

if (require.main === module) {
  deployMedLinkContract()
    .then((info) => {
      console.log('\n🎉 MedLink contract deployment completed!');
      console.log('📍 Contract Address:', info.contractAddress);
      console.log('🔗 Use this address in your frontend');
      console.log('\n✨ Contract is now available in Ganache!');
    })
    .catch((error) => {
      console.error('💥 Deployment failed:', error);
      process.exit(1);
    });
}

module.exports = { deployMedLinkContract };