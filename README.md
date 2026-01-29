# MedLink: Secure Organ Donation and Healthcare Data Sharing

MedLink is a blockchain-based platform that facilitates secure organ donation and healthcare data sharing through smart contracts on the Ethereum network. The platform uses role-based access control and implements a comprehensive workflow for donor registration, organ allocation, and electronic health record management.

## 🏗️ Architecture

The MedLink platform consists of four main smart contracts:

1. **AccessControl.sol** - Role-based access control system
2. **DonorRegistry.sol** - Donor registration and verification
3. **OrganAllocation.sol** - Organ request and matching system
4. **EHRRegistry.sol** - Electronic health record management

## 📋 Features

### Core Functionality

- **Donor Management**: Complete donor lifecycle from registration to activation
- **Organ Allocation**: Intelligent matching system with compatibility checks
- **EHR Management**: Secure health record storage with consent-based access
- **Role-Based Access**: Admin, Doctor, and Patient roles with specific permissions
- **Emergency Controls**: Pause functionality for system maintenance

### Security Features

- OpenZeppelin security standards
- ReentrancyGuard protection
- Pausable contracts for emergency situations
- Input validation and access control
- Event logging for audit trails

## 🚀 Getting Started

### Prerequisites

Ensure you have the following installed:

- [Node.js](https://nodejs.org/) (v14+ recommended)
- [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
- [Ganache](https://trufflesuite.com/ganache/) for local blockchain
- [Truffle](https://trufflesuite.com/truffle/) framework

### Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd medlink-blockchain
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start Ganache:**
   - Open Ganache GUI application
   - Create a new workspace or quickstart
   - Note the RPC server address (usually http://127.0.0.1:7545)

4. **Compile contracts:**
   ```bash
   npm run compile
   # or
   truffle compile
   ```

5. **Deploy to local network:**
   ```bash
   npm run deploy:ganache
   # or
   truffle migrate --network development
   ```

6. **Run tests:**
   ```bash
   npm test
   # or
   truffle test
   ```

## 📊 Contract Addresses (After Deployment)

After successful deployment, you'll see output similar to:

```
=== Deployment Summary ===
Network: development
Admin: 0x742d35Cc6634C0532925a3b8D112dEcD4114c316
MedLinkAccessControl: 0x8CdaF0CD259887258Bc13a92C0a6dA92698644C0
DonorRegistry: 0x345cA3e014Aaf5dcA488057592ee47305D9B3e10
OrganAllocation: 0xf25186B5081Ff5cE73482AD761DB0eB0d25abfBF
EHRRegistry: 0x8f0483125FCb9aaAEFA9209D8E9d7b9C8B9Fb90F
```

Save these addresses for frontend integration.

## 🔧 Configuration

### Network Configuration

The `truffle-config.js` file includes configurations for:

- **Development** (Ganache GUI): Port 7545
- **Ganache CLI**: Port 8545  
- **Sepolia Testnet**: Requires Infura API key
- **Goerli Testnet**: Backup testnet option

### Environment Variables

Create a `.env` file for testnet deployment:

```env
MNEMONIC="your twelve word mnemonic phrase here"
INFURA_PROJECT_ID="your-infura-project-id"
ETHERSCAN_API_KEY="your-etherscan-api-key"
```

## 📚 Contract Documentation

### AccessControl Contract

Manages role-based permissions for the entire system.

**Roles:**
- `ADMIN_ROLE`: System administrators
- `DOCTOR_ROLE`: Medical professionals  
- `PATIENT_ROLE`: Patients and donors

**Key Functions:**
```javascript
// Grant roles (admin only)
grantDoctorRole(address account)
grantPatientRole(address account)

// Emergency controls
emergencyPause()
emergencyUnpause()

// Role checks
isAdmin(address account) → bool
isDoctor(address account) → bool
isPatient(address account) → bool
```

### DonorRegistry Contract

Handles donor registration, verification, and activation workflow.

**Enums:**
```javascript
enum BloodType { A_POS, A_NEG, B_POS, B_NEG, O_POS, O_NEG, AB_POS, AB_NEG }
enum OrganType { HEART, LIVER, KIDNEY, LUNGS, PANCREAS }
enum DonorStatus { PENDING, VERIFIED, ACTIVE, REVOKED }
```

**Key Functions:**
```javascript
// Donor registration (anyone can register)
registerDonor(name, age, bloodType, organs[], medicalHistoryHash)

// Admin workflow
verifyDonor(donorId)        // Admin verifies donor
activateDonor(donorId)      // Admin activates verified donor
revokeDonor(donorId)        // Admin or donor can revoke

// Query functions
getDonor(donorId) → Donor
getActiveDonorsByBloodType(bloodType) → donorIds[]
getActiveDonorsByOrgan(organType) → donorIds[]
```

### OrganAllocation Contract

Manages organ requests, matching, and allocation workflow.

**Enums:**
```javascript
enum Urgency { LOW, MEDIUM, HIGH, CRITICAL }
enum AllocationStatus { PENDING, MATCHED, APPROVED, COMPLETED, CANCELLED }
```

**Key Functions:**
```javascript
// Patient functions
createOrganRequest(organType, urgency, bloodType, medicalNotes)
cancelAllocation(requestId, reason)

// Admin functions
matchDonorToRequest(requestId, donorId)
approveAllocation(requestId)
completeAllocation(requestId)

// Query functions
findCompatibleDonors(requestId) → CompatibilityScore[]
getOrganRequest(requestId) → OrganRequest
isBloodTypeCompatible(donorBlood, recipientBlood) → bool
```

### EHRRegistry Contract

Manages electronic health records with consent-based access control.

**Key Functions:**
```javascript
// Upload records
uploadEHR(patientAddress, dataHash, recordType)

// Consent management (patients only)
grantConsent(doctorAddress, purpose)
revokeConsent(doctorAddress)

// Access records (with proper permissions)
accessEHR(recordId, action) → dataHash

// Record management
updateEHRRecord(recordId, newDataHash)
deactivateEHRRecord(recordId)

// Query functions
getPatientRecords(patientAddress) → recordIds[]
getConsentStatus(patient, doctor) → ConsentRecord
hasAccessToPatient(patient, doctor) → bool
```

## 🧪 Testing

The project includes comprehensive test suites for all contracts:

```bash
# Run all tests
npm test

# Run specific test file
npx truffle test test/AccessControl.test.js
npx truffle test test/DonorRegistry.test.js
npx truffle test test/OrganAllocation.test.js
npx truffle test test/EHRRegistry.test.js
```

### Test Coverage

- ✅ Access control and role management
- ✅ Donor registration and workflow
- ✅ Organ allocation and matching
- ✅ EHR management and consent
- ✅ Emergency pause functionality
- ✅ Input validation and error handling
- ✅ Event emission verification
- ✅ Gas optimization testing

## 🌐 Deployment to Testnets

### Sepolia Testnet Deployment

1. **Get Sepolia ETH:**
   - Visit [Sepolia Faucet](https://sepoliafaucet.com/)
   - Request test ETH for your account

2. **Configure environment:**
   ```bash
   export MNEMONIC="your twelve word mnemonic"
   export INFURA_PROJECT_ID="your-infura-id"
   ```

3. **Deploy:**
   ```bash
   npm run deploy:sepolia
   # or
   truffle migrate --network sepolia
   ```

4. **Verify contracts** (optional):
   ```bash
   truffle run verify MedLinkAccessControl --network sepolia
   truffle run verify DonorRegistry --network sepolia
   truffle run verify OrganAllocation --network sepolia
   truffle run verify EHRRegistry --network sepolia
   ```

## 💰 Gas Estimates

Deployment costs on mainnet (estimated):

| Contract | Gas Limit | Gas Price (30 gwei) | Est. Cost (ETH) |
|----------|-----------|---------------------|-----------------|
| AccessControl | ~2,500,000 | 30 gwei | ~0.075 ETH |
| DonorRegistry | ~3,200,000 | 30 gwei | ~0.096 ETH |
| OrganAllocation | ~4,500,000 | 30 gwei | ~0.135 ETH |
| EHRRegistry | ~4,000,000 | 30 gwei | ~0.120 ETH |
| **Total** | **~14,200,000** | **30 gwei** | **~0.426 ETH** |

*Note: Gas costs vary with network conditions and gas prices.*

## 🔍 ABI Export

After deployment, export contract ABIs for frontend integration:

```bash
# Export all ABIs
mkdir -p abi
cp build/contracts/MedLinkAccessControl.json abi/
cp build/contracts/DonorRegistry.json abi/
cp build/contracts/OrganAllocation.json abi/
cp build/contracts/EHRRegistry.json abi/

# Extract just the ABI portion
node -e "
const fs = require('fs');
['MedLinkAccessControl', 'DonorRegistry', 'OrganAllocation', 'EHRRegistry'].forEach(name => {
  const contract = JSON.parse(fs.readFileSync(\`build/contracts/\${name}.json\`));
  fs.writeFileSync(\`abi/\${name}_ABI.json\`, JSON.stringify(contract.abi, null, 2));
});
console.log('ABIs exported successfully!');
"
```

## 🛠️ Web3.js Integration Examples

### Initialize Web3 Connection

```javascript
const Web3 = require('web3');
const web3 = new Web3('http://127.0.0.1:7545'); // Ganache

// Contract ABIs and addresses
const AccessControlABI = require('./abi/MedLinkAccessControl_ABI.json');
const DonorRegistryABI = require('./abi/DonorRegistry_ABI.json');
const OrganAllocationABI = require('./abi/OrganAllocation_ABI.json');
const EHRRegistryABI = require('./abi/EHRRegistry_ABI.json');

const contracts = {
  accessControl: new web3.eth.Contract(AccessControlABI, '0x...'),
  donorRegistry: new web3.eth.Contract(DonorRegistryABI, '0x...'),
  organAllocation: new web3.eth.Contract(OrganAllocationABI, '0x...'),
  ehrRegistry: new web3.eth.Contract(EHRRegistryABI, '0x...')
};
```

### Example Usage

```javascript
// Grant doctor role
await contracts.accessControl.methods
  .grantDoctorRole('0xdoctorAddress')
  .send({ from: adminAddress, gas: 100000 });

// Register donor
await contracts.donorRegistry.methods
  .registerDonor(
    "John Doe",           // name
    35,                   // age
    4,                    // BloodType.O_POS
    [0, 1],              // [OrganType.HEART, OrganType.LIVER]
    "QmIPFShash..."      // medical history hash
  )
  .send({ from: donorAddress, gas: 500000 });

// Create organ request
await contracts.organAllocation.methods
  .createOrganRequest(
    0,                    // OrganType.HEART
    3,                    // Urgency.CRITICAL
    4,                    // BloodType.O_POS
    "Urgent transplant needed"
  )
  .send({ from: patientAddress, gas: 300000 });

// Upload EHR
await contracts.ehrRegistry.methods
  .uploadEHR(
    patientAddress,
    "QmEHRhash...",
    "diagnosis"
  )
  .send({ from: patientAddress, gas: 200000 });
```

## 📝 API Reference

### Blood Type Compatibility Matrix

| Donor \\ Recipient | A+ | A- | B+ | B- | AB+ | AB- | O+ | O- |
|-------------------|----|----|----|----|-----|-----|----|----|
| **A+**            | ✅ | ❌ | ❌ | ❌ | ✅  | ❌  | ❌ | ❌ |
| **A-**            | ✅ | ✅ | ❌ | ❌ | ✅  | ✅  | ❌ | ❌ |
| **B+**            | ❌ | ❌ | ✅ | ❌ | ✅  | ❌  | ❌ | ❌ |
| **B-**            | ❌ | ❌ | ✅ | ✅ | ✅  | ✅  | ❌ | ❌ |
| **AB+**           | ❌ | ❌ | ❌ | ❌ | ✅  | ❌  | ❌ | ❌ |
| **AB-**           | ❌ | ❌ | ❌ | ❌ | ✅  | ✅  | ❌ | ❌ |
| **O+**            | ✅ | ❌ | ✅ | ❌ | ✅  | ❌  | ✅ | ❌ |
| **O-**            | ✅ | ✅ | ✅ | ✅ | ✅  | ✅  | ✅ | ✅ |

### Event Filters

```javascript
// Listen for new donor registrations
contracts.donorRegistry.events.DonorRegistered()
  .on('data', event => {
    console.log('New donor registered:', event.returnValues);
  });

// Listen for organ matches
contracts.organAllocation.events.OrganMatched()
  .on('data', event => {
    console.log('Organ matched:', event.returnValues);
  });

// Listen for EHR access
contracts.ehrRegistry.events.EHRAccessed()
  .on('data', event => {
    console.log('EHR accessed:', event.returnValues);
  });
```

## 🔒 Security Considerations

1. **Access Control**: All sensitive functions are protected by role-based access control
2. **Input Validation**: Comprehensive validation on all user inputs
3. **Reentrancy Protection**: OpenZeppelin's ReentrancyGuard implementation
4. **Emergency Stops**: Pausable functionality for emergency situations
5. **Audit Trail**: All actions emit events for transparency
6. **Data Privacy**: EHR data stored as hashes, actual data stored off-chain (IPFS)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

- Create an issue on GitHub
- Check the documentation in `/docs`
- Review test files for usage examples

## 🚀 Roadmap

- [ ] Integration with IPFS for EHR data storage
- [ ] Mobile app integration
- [ ] Multi-signature wallet support
- [ ] Advanced matching algorithms
- [ ] Cross-chain compatibility
- [ ] Oracle integration for real-world data

---

**Note**: This is a prototype implementation for educational purposes. For production use, conduct thorough security audits and comply with relevant healthcare regulations (HIPAA, GDPR, etc.).