# 🚀 MedLink Ganache Deployment - Complete Guide

## 📋 Pre-Deployment Checklist

### ✅ Requirements Verification

- [ ] **Ganache GUI Installed** - Download from https://trufflesuite.com/ganache/
- [ ] **Workspace Created** - Network ID: 5777, Port: 7545
- [ ] **Accounts Available** - Minimum 3 accounts with 100 ETH each
- [ ] **Project Linked** - MedLink project folder linked in Ganache
- [ ] **Node.js & npm** - Truffle framework dependencies

## 🏗️ Step-by-Step Deployment

### 1. 🔧 Ganache Configuration

#### Ganache GUI Setup:
```
Network Tab:
- Network Name: MedLink Development
- Network ID: 5777
- RPC Server: HTTP://127.0.0.1:7545
- Gas Limit: 6,721,975
- Gas Price: 20 (gwei)

Accounts Tab:
- Account Index: 0-9 (10 accounts)
- Balance: 100 ETH each
- Generate new mnemonic or use existing

Advanced Tab:
- Enable Automine
- Block Time: 0 seconds (instant mining)
```

### 2. 📦 Deploy Contracts

#### Option A: Quick Setup (Recommended)
```bash
# Run the automated setup script
./quick-setup.bat
```

#### Option B: Manual Step-by-Step
```bash
# Navigate to project directory
cd "C:\Users\devul\Desktop\Major project\Organ"

# Compile contracts
npm run compile

# Deploy to Ganache GUI
npm run deploy:ganache-gui

# Verify deployment
npm run verify:deployment

# Test transactions
npm run test:transactions
```

### 3. ✅ Verify Deployment Success

#### Check Ganache GUI Interface:

**Contracts Tab Should Show:**
```
✅ Migrations (0x5FbDB2...)
✅ MedLinkAccessControl (0xe7f1725E...)
✅ DonorRegistry (0x9fE46736...)
✅ OrganAllocation (0xCf7Ed3A...)
✅ EHRRegistry (0xa513E6E4...)
```

**Transactions Tab Should Show:**
```
Block 0: Genesis Block
Block 1: Migrations Deployment
Block 2: MedLinkAccessControl Deployment  
Block 3: DonorRegistry Deployment
Block 4: OrganAllocation Deployment
Block 5: EHRRegistry Deployment
Block 6: Doctor Role Assignment
Block 7: Patient Role Assignment
```

**Accounts Tab Should Show:**
```
Account 0 (Admin):   ~99.8 ETH (reduced by deployment gas)
Account 1 (Doctor):  ~99.99 ETH (reduced by role assignment gas)
Account 2 (Patient): ~99.99 ETH (reduced by role assignment gas)
Account 3-9:         100 ETH (unchanged)
```

## 🧪 Post-Deployment Testing

### Test Scenario 1: Patient Registration
```javascript
// In Truffle console: npm run console:ganache-gui
const DonorRegistry = await artifacts.require("DonorRegistry").deployed()
const accounts = await web3.eth.getAccounts()

// Patient (accounts[2]) registers as donor
await DonorRegistry.registerDonor(
  "O+", 
  ["Heart", "Kidney"], 
  "Healthy donor",
  { from: accounts[2] }
)
```

### Test Scenario 2: Admin Verification
```javascript
// Admin (accounts[0]) verifies donor
await DonorRegistry.verifyDonor(accounts[2], { from: accounts[0] })
```

### Test Scenario 3: Organ Request
```javascript
const OrganAllocation = await artifacts.require("OrganAllocation").deployed()

// Patient creates organ request
await OrganAllocation.createOrganRequest(
  "Heart",
  "O+", 
  1,
  "Urgent transplant needed",
  { from: accounts[2] }
)
```

## 📱 MetaMask Integration

### Import Accounts to MetaMask:

1. **Get Private Keys:**
   - Click key icon next to each account in Ganache
   - Copy private keys for accounts 0, 1, and 2

2. **Add Network to MetaMask:**
   ```
   Network Name: Ganache Local
   New RPC URL: http://127.0.0.1:7545
   Chain ID: 5777
   Currency Symbol: ETH
   Block Explorer URL: (leave blank)
   ```

3. **Import Accounts:**
   - Import Account → Private Key
   - Paste private keys for Admin, Doctor, Patient accounts
   - Verify balances match Ganache display

## 🔍 Monitoring & Debugging

### Real-time Monitoring:
- **Ganache Logs:** Watch console for transaction events
- **Block Explorer:** Navigate through blocks and transactions  
- **Gas Usage:** Monitor gas consumption patterns
- **Events:** Track smart contract events in Events tab

### Common Issues & Solutions:

#### ❌ "Port 7545 is not available"
- **Solution:** Close other Ganache instances or change port

#### ❌ "Network connection timeout"
- **Solution:** Verify Ganache is running and truffle-config.js matches

#### ❌ "Insufficient funds for gas"
- **Solution:** Ensure accounts have enough ETH (should start with 100 ETH)

#### ❌ "Contract not deployed"
- **Solution:** Run `npm run deploy:ganache-gui --reset` to redeploy

## 📊 Success Metrics

### ✅ Deployment Success Indicators:

1. **Console Output Shows:**
   ```
   🎉 DEPLOYMENT COMPLETED SUCCESSFULLY!
   📋 CONTRACT ADDRESSES FOR FRONTEND:
   ACCESS_CONTROL: "0x..."
   DONOR_REGISTRY: "0x..." 
   ORGAN_ALLOCATION: "0x..."
   EHR_REGISTRY: "0x..."
   ```

2. **Ganache GUI Shows:**
   - 5 total contracts deployed
   - 7+ blocks mined
   - Account balances reduced by gas costs
   - Transaction success status (green checkmarks)

3. **Role Verification Shows:**
   ```
   👑 Admin role verified: ✅
   🩺 Doctor role verified: ✅  
   👤 Patient role verified: ✅
   ```

## 🔧 Frontend Integration

### Update Contract Configuration:

After successful deployment, update your frontend configuration:

```javascript
// frontend/src/config/contracts.js
export const CONTRACT_ADDRESSES = {
  ACCESS_CONTROL: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
  DONOR_REGISTRY: "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0", 
  ORGAN_ALLOCATION: "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9",
  EHR_REGISTRY: "0xa513E6E4b8f2a923D98304B6D0666CAEC081b8CC"
}

export const GANACHE_CONFIG = {
  chainId: 5777,
  rpcUrl: "http://127.0.0.1:7545",
  networkName: "Ganache Local"
}
```

## 🎯 Final Validation Checklist

- [ ] **All 4 contracts deployed successfully**
- [ ] **Role assignments completed (Admin, Doctor, Patient)**
- [ ] **Contract addresses logged and available for frontend**
- [ ] **Ganache GUI shows contracts in Contracts tab**
- [ ] **Transaction history visible in Transactions tab**
- [ ] **Account balances reduced appropriately for gas costs**
- [ ] **Test transactions execute successfully**
- [ ] **MetaMask can connect to local network**
- [ ] **Private keys imported for role testing**
- [ ] **Frontend ready for contract address updates**

## 🚨 Troubleshooting

### If Deployment Fails:

1. **Check Ganache Status:**
   ```bash
   # Verify Ganache is running and accessible
   curl http://127.0.0.1:7545
   ```

2. **Reset and Redeploy:**
   ```bash
   # Clean rebuild and deploy
   npm run compile
   npm run deploy:ganache-gui --reset
   ```

3. **Check Logs:**
   - Review Ganache console for error messages
   - Check truffle migration output for specific errors
   - Verify account balances are sufficient

### If Tests Fail:
```bash
# Run individual verification steps
npm run verify:deployment
npm run test:transactions

# Or check in truffle console
npm run console:ganache-gui
```

---

**🎉 Congratulations!** Your MedLink blockchain is now deployed and ready for development. Keep Ganache running during development to maintain blockchain state.

For additional support, check the detailed setup guide in `setup-ganache.md` or run the verification scripts to troubleshoot issues.