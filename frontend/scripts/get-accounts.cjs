const { ethers } = require('ethers');

async function getGanacheAccounts() {
  const provider = new ethers.providers.JsonRpcProvider('http://localhost:7545');
  const accounts = await provider.listAccounts();
  
  console.log('🏦 Ganache Accounts:');
  accounts.forEach((account, index) => {
    const role = index === 0 ? 'Doctor' : index === 1 ? 'Patient' : index === 2 ? 'Admin1' : index === 3 ? 'Admin2' : `Account${index + 1}`;
    console.log(`${index + 1}. ${role}: ${account}`);
  });
  
  return accounts;
}

getGanacheAccounts().catch(console.error);