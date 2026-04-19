/**
 * Transaction Decoder for Ganache
 * 
 * This script helps decode Ganache transaction input data to see the actual parameters
 * sent to the smart contract.
 * 
 * Usage:
 *   node decode-transaction.js <transaction_hash>
 */

// Web3 v4+ exports the class as a named export
const { Web3 } = require('web3');
const fs = require('fs');
const path = require('path');

// Connect to Ganache
const web3 = new Web3('http://localhost:7545');

// Load DonorRegistry ABI
const donorRegistryArtifact = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'build/contracts/DonorRegistry.json'), 'utf8')
);

async function decodeTransaction(txHash) {
  try {
    console.log('🔍 Fetching transaction:', txHash);
    console.log('');
    
    // Get transaction
    const tx = await web3.eth.getTransaction(txHash);
    
    if (!tx) {
      console.error('❌ Transaction not found!');
      return;
    }
    
    console.log('📊 TRANSACTION OVERVIEW');
    console.log('======================');
    console.log('From:', tx.from);
    console.log('To:', tx.to);
    console.log('Value:', web3.utils.fromWei(tx.value, 'ether'), 'ETH');
    console.log('Gas:', tx.gas);
    console.log('Block Number:', tx.blockNumber);
    console.log('');
    
    // Get transaction receipt for events
    const receipt = await web3.eth.getTransactionReceipt(txHash);
    
    if (receipt) {
      console.log('⛽ GAS USED:', receipt.gasUsed);
      console.log('✅ Status:', receipt.status ? 'Success' : 'Failed');
      console.log('');
    }
    
    // Decode input data
    if (tx.input && tx.input !== '0x') {
      console.log('📝 DECODED PARAMETERS');
      console.log('====================');
      
      // Get method signature (first 10 characters including 0x)
      const methodId = tx.input.slice(0, 10);
      
      // Find matching method in ABI
      const method = donorRegistryArtifact.abi.find(item => {
        if (item.type === 'function') {
          const signature = web3.eth.abi.encodeFunctionSignature(item);
          return signature === methodId;
        }
        return false;
      });
      
      if (method) {
        console.log('Function:', method.name);
        console.log('');
        
        // Decode parameters
        const params = web3.eth.abi.decodeParameters(
          method.inputs,
          tx.input.slice(10)
        );
        
        // Display each parameter
        method.inputs.forEach((input, index) => {
          let value = params[index];
          
          // Format based on type
          if (input.type.includes('uint')) {
            value = value.toString();
          } else if (input.type.includes('[]')) {
            // Array - decode enums if needed
            if (input.name === '_organs') {
              const organTypes = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'PANCREAS'];
              value = value.map(v => `${organTypes[v]} (${v})`).join(', ');
            } else {
              value = JSON.stringify(value);
            }
          } else if (input.name === '_bloodType') {
            const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
            value = `${bloodTypes[value]} (enum ${value})`;
          }
          
          console.log(`  ${input.name} (${input.type}): ${value}`);
        });
        
        console.log('');
      } else {
        console.log('⚠️  Could not decode method signature:', methodId);
        console.log('Raw input:', tx.input);
      }
    }
    
    // Decode events
    if (receipt && receipt.logs.length > 0) {
      console.log('📢 EVENTS EMITTED');
      console.log('================');
      
      receipt.logs.forEach((log, i) => {
        try {
          // Find matching event in ABI
          const event = donorRegistryArtifact.abi.find(item => {
            if (item.type === 'event') {
              const signature = web3.eth.abi.encodeEventSignature(item);
              return signature === log.topics[0];
            }
            return false;
          });
          
          if (event) {
            console.log(`\nEvent ${i + 1}: ${event.name}`);
            
            // Decode event data
            const decoded = web3.eth.abi.decodeLog(
              event.inputs,
              log.data,
              log.topics.slice(1)
            );
            
            event.inputs.forEach(input => {
              let value = decoded[input.name];
              
              if (input.type.includes('uint')) {
                value = value.toString();
              } else if (input.name === 'bloodType') {
                const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];
                value = `${bloodTypes[value]} (enum ${value})`;
              }
              
              console.log(`  ${input.name}: ${value}`);
            });
          }
        } catch (err) {
          console.log(`  [Event ${i + 1} could not be decoded]`);
        }
      });
      
      console.log('');
    }
    
    console.log('✅ Decoding complete!');
    console.log('');
    console.log('💡 TIP: In Ganache GUI:');
    console.log('   - Go to "TRANSACTIONS" tab');
    console.log('   - Click on your transaction');
    console.log('   - Click "EVENTS" tab to see decoded event parameters');
    console.log('   - Click "TX DATA" tab to see raw hex input');
    
  } catch (error) {
    console.error('❌ Error decoding transaction:', error.message);
  }
}

// Get transaction hash from command line
const txHash = process.argv[2];

if (!txHash) {
  console.log('');
  console.log('📖 USAGE:');
  console.log('   node decode-transaction.js <transaction_hash>');
  console.log('');
  console.log('📝 EXAMPLE:');
  console.log('   node decode-transaction.js 0x1234567890abcdef...');
  console.log('');
  console.log('🔍 WHERE TO FIND TX HASH:');
  console.log('   1. Open your browser console (F12)');
  console.log('   2. Submit a donor registration');
  console.log('   3. Look for "Transaction Hash:" in the console output');
  console.log('   4. Or copy from Ganache "TRANSACTIONS" tab');
  console.log('');
  process.exit(1);
}

decodeTransaction(txHash);
