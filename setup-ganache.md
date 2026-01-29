# 🔧 Ganache Setup Guide for MedLink

## 📋 Requirements Checklist

### ✅ Installation Requirements
- [ ] Install Ganache GUI or ganache-cli
- [ ] Create workspace with network ID 5777
- [ ] Configure 3 specific accounts for roles
- [ ] Deploy all 4 contracts
- [ ] Verify deployment in Ganache interface

## 🚀 Step 1: Install Ganache

### Option A: Ganache GUI (Recommended for Visual Interface)
```bash
# Download from: https://trufflesuite.com/ganache/
# Or install via npm
npm install -g ganache
```

### Option B: Ganache CLI (Command Line)
```bash
npm install -g ganache-cli
```

## 🏗️ Step 2: Ganache Workspace Setup

### For Ganache GUI:
1. **Create New Workspace:**
   - Open Ganache GUI
   - Click "New Workspace"
   - Name: "MedLink Development"

2. **Configure Network:**
   - **Network ID:** `5777`
   - **RPC Server:** `HTTP://127.0.0.1:7545`
   - **Gas Limit:** `6721975`
   - **Gas Price:** `20000000000` (20 gwei)

3. **Account Settings:**
   - **Number of Accounts:** `10` (minimum 3 required)
   - **Ether per Account:** `100` ETH
   - **Mnemonic:** Use default or set custom

4. **Truffle Integration:**
   - Link truffle project: Select the MedLink project folder
   - This enables contract tracking in Ganache

### For Ganache CLI:
```bash
# Start Ganache CLI with specific configuration
ganache-cli \
  --networkId 5777 \
  --port 8545 \
  --accounts 10 \
  --defaultBalanceEther 100 \
  --gasLimit 6721975 \
  --gasPrice 20000000000 \
  --deterministic \
  --verbose
```

## 👥 Step 3: Account Role Assignment

The migration script automatically assigns roles to specific accounts:

| Account Index | Role | Address (Example) | Starting Balance |
|--------------|------|------------------|------------------|
| 0 | **Admin** | 0x627306... | 100 ETH |
| 1 | **Doctor** | 0x17F6AD... | 100 ETH |
| 2 | **Patient** | 0x5c6B0f... | 100 ETH |
| 3-9 | **Additional Patients** | Various | 100 ETH each |

## 🚀 Step 4: Deploy Contracts

### Method 1: Deploy to Ganache GUI
```bash
cd "C:\Users\devul\Desktop\Major project\Organ"
truffle migrate --network ganache_gui --reset
```

### Method 2: Deploy to Ganache CLI
```bash
cd "C:\Users\devul\Desktop\Major project\Organ"
truffle migrate --network ganache --reset
```

## 📊 Step 5: Verify Deployment in Ganache

### ✅ Contracts Tab Verification:
Should display 5 contracts:
1. **Migrations** (Truffle system contract)
2. **MedLinkAccessControl** - Role management
3. **DonorRegistry** - Donor registration and verification
4. **OrganAllocation** - Organ matching and allocation
5. **EHRRegistry** - Electronic Health Records

### ✅ Blocks Tab Verification:
- **Block 0:** Genesis block
- **Block 1:** Migrations deployment
- **Block 2-5:** Contract deployments
- **Block 6-8:** Role assignment transactions

### ✅ Transactions Tab Verification:
Each deployment creates transactions showing:
- **From:** Admin account (0x627306...)
- **To:** Contract creation (null)
- **Value:** 0 ETH
- **Gas Used:** Actual gas consumption
- **Status:** Success (green checkmark)

### ✅ Accounts Tab Verification:
- **Account 0 (Admin):** Reduced balance due to deployment gas costs
- **Account 1 (Doctor):** ~100 ETH (small reduction from role assignment)
- **Account 2 (Patient):** ~100 ETH (small reduction from role assignment)

### ✅ Events Tab Verification:
Should show events for:
- Contract deployments
- Role assignments (AdminRoleGranted, DoctorRoleGranted, PatientRoleGranted)

## 🧪 Step 6: Test Transactions

### Test Doctor Registration (from Doctor account):
```javascript
// In truffle console: truffle console --network ganache_gui
const DonorRegistry = await artifacts.require("DonorRegistry").deployed()
const accounts = await web3.eth.getAccounts()

// Register as donor from doctor account (should fail - only patients can register)
await DonorRegistry.registerDonor(
  "O+", 
  ["Heart", "Kidney"], 
  "Medical history here",
  { from: accounts[1] }
)
```

### Test Patient Registration (from Patient account):
```javascript
// Register as donor from patient account (should succeed)
await DonorRegistry.registerDonor(
  "O+", 
  ["Heart", "Kidney"], 
  "Healthy donor, no medical issues",
  { from: accounts[2] }
)
```

## 📱 Step 7: MetaMask Integration

### Import Accounts to MetaMask:
1. **Get Private Keys from Ganache:**
   - Ganache GUI: Click on key icon next to each account
   - Ganache CLI: Private keys displayed in startup logs

2. **Add Network to MetaMask:**
   - **Network Name:** Ganache Local
   - **RPC URL:** http://127.0.0.1:7545 (GUI) or http://127.0.0.1:8545 (CLI)
   - **Chain ID:** 5777 (GUI) or 1337 (CLI)
   - **Currency Symbol:** ETH

3. **Import Test Accounts:**
   - Import Admin, Doctor, and Patient private keys
   - Verify balances match Ganache display

## 🔍 Monitoring and Debugging

### Real-time Monitoring:
- **Ganache Logs:** Watch for transaction events in real-time
- **Block Explorer:** Navigate blocks and transactions
- **Gas Usage:** Monitor gas consumption patterns
- **Event Logs:** Track smart contract events

### Common Issues:
1. **Port Conflicts:** Ensure no other services use ports 7545/8545
2. **Network Mismatch:** Verify truffle-config.js matches Ganache settings
3. **Account Issues:** Ensure accounts have sufficient ETH for gas
4. **Contract Errors:** Check Ganache logs for detailed error messages

## 🎯 Success Criteria

✅ **Deployment Success:**
- All 4 contracts deployed successfully
- Contract addresses logged in migration output
- Role assignments completed without errors

✅ **Ganache Verification:**
- Contracts visible in Ganache GUI
- Transactions recorded in blockchain
- Account balances reduced by gas costs
- Events logged correctly

✅ **Frontend Integration Ready:**
- Contract addresses available for frontend configuration
- Accounts ready for MetaMask integration
- Test transactions possible from all role accounts

## 📝 Contract Addresses Template

After successful deployment, update your frontend with:

```javascript
// Update in frontend/src/config/contracts.js
export const CONTRACT_ADDRESSES = {
  ACCESS_CONTROL: "0x...", // From migration output
  DONOR_REGISTRY: "0x...", // From migration output
  ORGAN_ALLOCATION: "0x...", // From migration output
  EHR_REGISTRY: "0x..." // From migration output
}

export const NETWORK_CONFIG = {
  chainId: 5777,
  rpcUrl: "http://127.0.0.1:7545",
  networkName: "Ganache Local"
}
```

---
**Note:** Keep Ganache running during development to maintain blockchain state and enable real-time transaction monitoring.