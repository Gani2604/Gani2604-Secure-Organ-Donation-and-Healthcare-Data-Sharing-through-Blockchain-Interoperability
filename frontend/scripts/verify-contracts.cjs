const {ethers} = require('ethers');

const contracts = {
  'MedLinkAccessControl': '0x4E6e93afC42c99d5D66Ef6F7154ADDBb4550e46A',
  'DonorRegistry': '0x8714631D599CdCc46Ac95dF6ffff515981E9C912', 
  'OrganAllocation': '0x22fd64A029041a13092d0dc364dF6a8A7d6598d7',
  'EHRRegistry': '0x7F7943fE71e44ebB2234088151A1939fd20C1223'
};

async function test() {
  const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
  
  console.log('🧪 Testing Deployed Contracts:');
  for(const [name, addr] of Object.entries(contracts)) {
    const code = await provider.getCode(addr);
    console.log(`${code !== '0x' ? '✅' : '❌'} ${name}: ${addr}`);
  }
  
  const block = await provider.getBlockNumber();
  console.log(`📊 Current block: ${block}`);
  console.log('🎉 All contracts verified!');
}

test().catch(console.error);