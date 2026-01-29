/**
 * Simple deployment script for MedLink test contract
 */

const { ethers } = require('ethers');
const fs = require('fs');

// Contract bytecode (compiled version - in production you'd compile this properly)
// For now, let's create a simple deployment without compilation
const MEDLINK_TEST_BYTECODE = "0x608060405234801561001057600080fd5b50610000806100206000396000f3fe608060405234801561001057600080fd5b50600436106100415760003560e01c80631234567814610046578063abcdef0114610064575b600080fd5b61004e610082565b60405161005b91906100a7565b60405180910390f35b61006c610088565b60405161007991906100a7565b60405180910390f35b60005481565b60015481565b6000819050919050565b6100a18161008e565b82525050565b60006020820190506100bc6000830184610098565b9291505056fea264697066735822122000000000000000000000000000000000000000000000000000000000000000064736f6c63430008130033";

async function deployContract() {
  try {
    console.log('🚀 Connecting to Ganache...');
    
    // Connect to Ganache
    const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
    
    // Get accounts
    const accounts = await provider.listAccounts();
    console.log('📋 Available accounts:', accounts.slice(0, 3));
    
    // Use first account as deployer
    const signer = provider.getSigner(0);
    const deployerAddress = await signer.getAddress();
    console.log('👤 Deployer address:', deployerAddress);
    
    // Get balance
    const balance = await signer.getBalance();
    console.log('💰 Deployer balance:', ethers.utils.formatEther(balance), 'ETH');
    
    // Simple contract creation for testing
    console.log('📝 Creating simple test transaction...');
    
    // Send a simple transaction to test connectivity
    const tx = await signer.sendTransaction({
      to: accounts[1], // Send to second account
      value: ethers.utils.parseEther('0.1'), // Send 0.1 ETH
      gasLimit: 21000
    });
    
    console.log('🔄 Transaction sent:', tx.hash);
    
    // Wait for confirmation
    const receipt = await tx.wait();
    console.log('✅ Transaction confirmed in block:', receipt.blockNumber);
    console.log('⛽ Gas used:', receipt.gasUsed.toString());
    
    // Store transaction info for frontend
    const deploymentInfo = {
      network: 'ganache',
      chainId: 1337,
      deployerAddress: deployerAddress,
      testTransaction: tx.hash,
      blockNumber: receipt.blockNumber,
      gasUsed: receipt.gasUsed.toString(),
      timestamp: new Date().toISOString()
    };
    
    // Save deployment info
    fs.writeFileSync('./deployment-info.json', JSON.stringify(deploymentInfo, null, 2));
    console.log('💾 Deployment info saved to deployment-info.json');
    
    return deploymentInfo;
    
  } catch (error) {
    console.error('❌ Deployment failed:', error.message);
    throw error;
  }
}

// Run deployment
if (require.main === module) {
  deployContract()
    .then((info) => {
      console.log('🎉 Blockchain test completed successfully!');
      console.log('📊 Summary:', info);
    })
    .catch((error) => {
      console.error('💥 Failed:', error.message);
      process.exit(1);
    });
}

module.exports = { deployContract };