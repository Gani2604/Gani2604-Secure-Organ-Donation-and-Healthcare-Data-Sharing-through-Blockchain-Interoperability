/**
 * MedLink Smart Contract Deployment Script
 */

const { ethers } = require('ethers');
const solc = require('solc');
const fs = require('fs');
const path = require('path');

// Read the Solidity contract
function readContract() {
  const contractPath = path.join(__dirname, '../src/contracts/MedLinkTest.sol');
  return fs.readFileSync(contractPath, 'utf8');
}

// Compile the Solidity contract
function compileContract(source) {
  const input = {
    language: 'Solidity',
    sources: {
      'MedLinkTest.sol': {
        content: source,
      },
    },
    settings: {
      outputSelection: {
        '*': {
          '*': ['*'],
        },
      },
    },
  };

  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  
  if (output.errors) {
    output.errors.forEach(error => {
      if (error.severity === 'error') {
        console.error('❌ Compilation error:', error.message);
      } else {
        console.warn('⚠️ Warning:', error.message);
      }
    });
  }

  const contract = output.contracts['MedLinkTest.sol']['MedLinkTest'];
  return {
    abi: contract.abi,
    bytecode: contract.evm.bytecode.object
  };
}

async function deployMedLinkContract() {
  try {
    console.log('🚀 Starting MedLink contract deployment...');
    
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    const signer = provider.getSigner(0);
    const deployerAddress = await signer.getAddress();
    
    console.log('👤 Deployer:', deployerAddress);
    
    // Read and compile contract
    console.log('📝 Reading contract source...');
    const contractSource = readContract();
    
    console.log('🔨 Compiling contract...');
    const { abi, bytecode } = compileContract(contractSource);
    
    console.log('📄 Contract ABI generated');
    console.log('💻 Bytecode length:', bytecode.length);
    
    // Create contract factory
    const contractFactory = new ethers.ContractFactory(abi, bytecode, signer);
    
    console.log('🚀 Deploying contract...');
    const contract = await contractFactory.deploy();
    
    console.log('⏳ Waiting for deployment confirmation...');
    await contract.deployed();
    
    console.log('✅ Contract deployed successfully!');
    console.log('📍 Contract address:', contract.address);
    console.log('🔗 Transaction hash:', contract.deployTransaction.hash);
    
    // Test the contract
    console.log('🧪 Testing contract functionality...');
    
    // Create a patient record
    console.log('👤 Creating patient record...');
    const tx = await contract.createPatientRecord('John Doe', 30, 'O+');
    const receipt = await tx.wait();
    
    console.log('📝 Patient record created!');
    console.log('🔗 Transaction hash:', tx.hash);
    console.log('🎯 Gas used:', receipt.gasUsed.toString());
    
    // Get the patient record
    console.log('📖 Fetching patient record...');
    const patientRecord = await contract.getPatientRecord(1);
    console.log('👤 Patient details:', {
      name: patientRecord.name,
      age: patientRecord.age.toString(),
      bloodType: patientRecord.bloodType,
      address: patientRecord.patientAddress
    });
    
    // Save deployment information
    const deploymentInfo = {
      network: 'ganache',
      chainId: 1337,
      contractAddress: contract.address,
      deployerAddress: deployerAddress,
      deploymentTransaction: contract.deployTransaction.hash,
      abi: abi,
      testPatientId: 1,
      testTransactionHash: tx.hash,
      gasUsed: receipt.gasUsed.toString(),
      timestamp: new Date().toISOString()
    };
    
    fs.writeFileSync('./contract-deployment.json', JSON.stringify(deploymentInfo, null, 2));
    console.log('💾 Deployment info saved to contract-deployment.json');
    
    return deploymentInfo;
    
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    if (error.reason) {
      console.error('🔍 Reason:', error.reason);
    }
    throw error;
  }
}

// Run deployment
if (require.main === module) {
  deployMedLinkContract()
    .then((info) => {
      console.log('🎉 MedLink contract deployment completed!');
      console.log('📊 Contract Address:', info.contractAddress);
      console.log('🔗 Use this address in your frontend configuration');
    })
    .catch((error) => {
      console.error('💥 Deployment failed:', error.message);
      process.exit(1);
    });
}

module.exports = { deployMedLinkContract };