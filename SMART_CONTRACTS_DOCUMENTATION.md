# SMART CONTRACTS DOCUMENTATION
## Blockchain-Based Organ Donation Management System (MedLink)

**Document Version:** 1.0  
**Last Updated:** November 9, 2025  
**Solidity Version:** ^0.8.0  
**Total Contracts:** 5 Core Contracts + 1 Utility Contract

---

## TABLE OF CONTENTS

1. [Overview](#overview)
2. [Contract Architecture](#contract-architecture)
3. [Smart Contracts List](#smart-contracts-list)
4. [Detailed Contract Documentation](#detailed-contract-documentation)
5. [Contract Interactions](#contract-interactions)
6. [Gas Optimization Strategies](#gas-optimization-strategies)
7. [Security Features](#security-features)
8. [Summary Table](#summary-table)

---

## OVERVIEW

The MedLink platform uses a modular smart contract architecture deployed on the Ethereum blockchain. The contracts manage role-based access control, donor registration, organ allocation, and Electronic Health Records (EHR) with consent-based access.

### Key Features:
- **Decentralized**: Immutable records on blockchain
- **Secure**: Role-based access control with OpenZeppelin standards
- **Transparent**: All transactions are auditable
- **Privacy-Preserving**: EHR data stored as IPFS hashes
- **Emergency Controls**: Pausable functionality for security incidents

---

## CONTRACT ARCHITECTURE

```
┌─────────────────────────────────────────┐
│     MedLinkAccessControl (Base)        │
│  - Role Management (Admin/Doctor/Patient)│
│  - Pausable & ReentrancyGuard          │
└─────────────────────────────────────────┘
              ▲         ▲         ▲
              │         │         │
      ┌───────┴──┐  ┌──┴────┐  ┌─┴──────────┐
      │          │  │       │  │            │
┌─────────┐ ┌──────────┐ ┌──────────┐ ┌─────────┐
│ Donor   │ │   EHR    │ │  Organ   │ │Migrations│
│Registry │ │Registry  │ │Allocation│ │(Utility) │
└─────────┘ └──────────┘ └──────────┘ └─────────┘
```

**Inheritance Hierarchy:**
- All core contracts inherit from `MedLinkAccessControl`
- `MedLinkAccessControl` inherits from OpenZeppelin's `AccessControl`, `Pausable`, and `ReentrancyGuard`

---

## SMART CONTRACTS LIST

### 1. **MedLinkAccessControl.sol** (Base Contract)
- **Category**: Access Control & Security
- **Purpose**: Role-based access management for the entire ecosystem
- **Location**: `contracts/AccessControl.sol`
- **Lines of Code**: 218
- **Deployed Status**: Base contract (inherited by others)

### 2. **DonorRegistry.sol**
- **Category**: Donor Management
- **Purpose**: Handle donor registration, verification, and organ pledges
- **Location**: `contracts/DonorRegistry.sol`
- **Lines of Code**: 342
- **Deployed Status**: Standalone deployment

### 3. **EHRRegistry.sol**
- **Category**: Health Records Management
- **Purpose**: Manage Electronic Health Records with consent-based access
- **Location**: `contracts/EHRRegistry.sol`
- **Lines of Code**: 518
- **Deployed Status**: Standalone deployment

### 4. **OrganAllocation.sol**
- **Category**: Organ Matching & Allocation
- **Purpose**: Handle organ requests, matching, and allocation workflow
- **Location**: `contracts/OrganAllocation.sol`
- **Lines of Code**: 467
- **Deployed Status**: Standalone deployment (requires DonorRegistry address)

### 5. **Migrations.sol** (Utility)
- **Category**: Deployment Management
- **Purpose**: Track migration state for Truffle/Hardhat deployments
- **Location**: `contracts/Migrations.sol`
- **Lines of Code**: 17
- **Deployed Status**: Utility contract (deployment helper)

---

## DETAILED CONTRACT DOCUMENTATION

---

## CONTRACT 1: MedLinkAccessControl

### **Contract Information**
- **File**: `contracts/AccessControl.sol`
- **Inherits From**: `AccessControl`, `Pausable`, `ReentrancyGuard` (OpenZeppelin)
- **Deployed Independently**: No (Base contract for inheritance)
- **License**: MIT

### **Purpose**
Provides role-based access control for the entire MedLink ecosystem with three main roles: ADMIN, DOCTOR, and PATIENT. Includes emergency pause functionality and reentrancy protection.

### **State Variables**
| Variable | Type | Visibility | Description |
|----------|------|------------|-------------|
| `ADMIN_ROLE` | bytes32 | public constant | Keccak256 hash identifier for admin role |
| `DOCTOR_ROLE` | bytes32 | public constant | Keccak256 hash identifier for doctor role |
| `PATIENT_ROLE` | bytes32 | public constant | Keccak256 hash identifier for patient role |
| `adminCount` | uint256 | private | Total number of admins |
| `doctorCount` | uint256 | private | Total number of doctors |
| `patientCount` | uint256 | private | Total number of patients |

### **Constructor Parameters**
```solidity
constructor(address _admin)
```
- `_admin`: Address of the initial admin (cannot be zero address)

### **Modifiers**
| Modifier | Description |
|----------|-------------|
| `onlyAdmin()` | Restricts function access to admin role only |
| `onlyDoctor()` | Restricts function access to doctor role only |
| `onlyPatient()` | Restricts function access to patient role only |
| `onlyDoctorOrPatient()` | Allows access to either doctor or patient roles |

### **Key Functions**

#### **Role Management Functions**
1. **grantAdminRole**(address account)
   - Grants admin role to an account
   - Access: Admin only
   - Emits: `RoleGranted` event

2. **grantDoctorRole**(address account)
   - Grants doctor role to an account
   - Access: Admin only
   - Emits: `RoleGranted` event

3. **grantPatientRole**(address account)
   - Grants patient role to an account
   - Access: Admin only
   - Emits: `RoleGranted` event

4. **revokeAdminRole**(address account)
   - Revokes admin role from an account
   - Access: Admin only (cannot revoke own role)
   - Emits: `RoleRevoked` event

5. **revokeDoctorRole**(address account)
   - Revokes doctor role from an account
   - Access: Admin only
   - Emits: `RoleRevoked` event

6. **revokePatientRole**(address account)
   - Revokes patient role from an account
   - Access: Admin only
   - Emits: `RoleRevoked` event

#### **Emergency Control Functions**
7. **emergencyPause**()
   - Pauses all contract operations in case of emergency
   - Access: Admin only
   - Emits: `EmergencyPause` event

8. **emergencyUnpause**()
   - Resumes contract operations after pause
   - Access: Admin only
   - Emits: `EmergencyUnpause` event

#### **Query Functions**
9. **isAdmin**(address account) → bool
   - Check if account has admin role

10. **isDoctor**(address account) → bool
    - Check if account has doctor role

11. **isPatient**(address account) → bool
    - Check if account has patient role

12. **getAdminCount**() → uint256
    - Returns total number of admins

13. **getDoctorCount**() → uint256
    - Returns total number of doctors

14. **getPatientCount**() → uint256
    - Returns total number of patients

### **Events**
```solidity
event EmergencyPause(address indexed admin);
event EmergencyUnpause(address indexed admin);
```

### **Security Features**
- ✅ Role-based access control (OpenZeppelin AccessControl)
- ✅ Pausable functionality for emergency scenarios
- ✅ ReentrancyGuard protection
- ✅ Zero address validation
- ✅ Self-revocation prevention for admins

---

## CONTRACT 2: DonorRegistry

### **Contract Information**
- **File**: `contracts/DonorRegistry.sol`
- **Inherits From**: `MedLinkAccessControl`
- **Deployed Independently**: Yes
- **License**: MIT

### **Purpose**
Manages the complete donor lifecycle including registration, verification by admins, activation, and revocation. Stores donor pledges with blood type compatibility and organ availability data.

### **Enumerations**
```solidity
enum BloodType { A_POS, A_NEG, B_POS, B_NEG, O_POS, O_NEG, AB_POS, AB_NEG }
enum OrganType { HEART, LIVER, KIDNEY, LUNGS, PANCREAS }
enum DonorStatus { PENDING, VERIFIED, ACTIVE, REVOKED }
```

### **Structs**
```solidity
struct Donor {
    uint256 id;
    address walletAddress;
    string name;
    uint256 age;
    BloodType bloodType;
    OrganType[] organs;
    string medicalHistoryHash;
    DonorStatus status;
    uint256 timestamp;
    address verifiedBy;
}
```

### **State Variables**
| Variable | Type | Description |
|----------|------|-------------|
| `donorCounter` | uint256 | Auto-incrementing donor ID counter |
| `donors` | mapping(uint256 => Donor) | Donor ID to donor details mapping |
| `addressToDonorId` | mapping(address => uint256) | Wallet address to donor ID mapping |
| `donorsByBloodType` | mapping(BloodType => uint256[]) | Blood type to donor IDs array |
| `donorsByOrgan` | mapping(OrganType => uint256[]) | Organ type to donor IDs array |

### **Constructor Parameters**
```solidity
constructor(address _admin)
```
- `_admin`: Initial admin address (passed to MedLinkAccessControl)

### **Key Functions**

#### **Donor Registration**
1. **registerDonor**(string name, uint256 age, BloodType bloodType, OrganType[] organs, string medicalHistoryHash)
   - Register a new donor pledge
   - Access: Public (any address can register)
   - Validations:
     - Name cannot be empty
     - Age between 18-70 years
     - At least one organ pledged
     - Medical history hash required
   - Emits: `DonorRegistered` event

#### **Admin Functions**
2. **verifyDonor**(uint256 donorId)
   - Verify a pending donor after document verification
   - Access: Admin only
   - Status: PENDING → VERIFIED
   - Emits: `DonorVerified`, `DonorStatusUpdated` events

3. **activateDonor**(uint256 donorId)
   - Activate a verified donor for organ matching
   - Access: Admin only
   - Status: VERIFIED → ACTIVE
   - Emits: `DonorStatusUpdated` event

4. **revokeDonor**(uint256 donorId)
   - Revoke donor registration
   - Access: Admin or donor themselves
   - Status: Any → REVOKED
   - Emits: `DonorRevoked`, `DonorStatusUpdated` events

#### **Query Functions**
5. **getDonor**(uint256 donorId) → (id, walletAddress, name, age, bloodType, organs[], medicalHistoryHash, status, timestamp, verifiedBy)
   - Get complete donor information

6. **getDonorIdByAddress**(address walletAddress) → uint256
   - Get donor ID from wallet address

7. **getActiveDonorsByBloodType**(BloodType bloodType) → uint256[]
   - Get all active donors with specific blood type

8. **getActiveDonorsByOrgan**(OrganType organType) → uint256[]
   - Get all active donors who pledged specific organ

9. **getTotalDonors**() → uint256
   - Get total number of registered donors

10. **getDonorsByStatus**(DonorStatus status) → uint256[]
    - Get all donors with specific status

11. **isDonorRegistered**(address walletAddress) → bool
    - Check if address is registered as donor

12. **getDonorOrgans**(uint256 donorId) → OrganType[]
    - Get list of organs pledged by donor

### **Events**
```solidity
event DonorRegistered(uint256 indexed donorId, address indexed donorAddress, string name, BloodType bloodType);
event DonorVerified(uint256 indexed donorId, address indexed verifiedBy, uint256 timestamp);
event DonorRevoked(uint256 indexed donorId, address indexed revokedBy, uint256 timestamp);
event DonorStatusUpdated(uint256 indexed donorId, DonorStatus oldStatus, DonorStatus newStatus);
```

### **Workflow**
```
1. Donor registers → Status: PENDING
2. Admin verifies documents → Status: VERIFIED
3. Admin activates donor → Status: ACTIVE
4. Organ matching begins → Eligible for allocation
5. [Optional] Donor/Admin revokes → Status: REVOKED
```

---

## CONTRACT 3: EHRRegistry

### **Contract Information**
- **File**: `contracts/EHRRegistry.sol`
- **Inherits From**: `MedLinkAccessControl`
- **Deployed Independently**: Yes
- **License**: MIT

### **Purpose**
Manages Electronic Health Records (EHR) with consent-based access control. Patients can grant/revoke consent to doctors for accessing their medical records. All access is logged for audit trails.

### **Structs**
```solidity
struct EHRRecord {
    uint256 recordId;
    address patientAddress;
    string dataHash;              // IPFS hash or SHA256
    address uploadedBy;
    uint256 timestamp;
    string recordType;            // "diagnosis", "prescription", "lab_result"
    bool isActive;
    mapping(address => bool) accessList;
}

struct ConsentRecord {
    address patient;
    address doctor;
    uint256 grantedTimestamp;
    uint256 revokedTimestamp;
    bool isActive;
    string purpose;
}

struct AccessLog {
    address accessor;
    uint256 recordId;
    uint256 timestamp;
    string action;                // "view", "download", "upload", "update"
}
```

### **State Variables**
| Variable | Type | Description |
|----------|------|-------------|
| `recordCounter` | uint256 | Auto-incrementing record ID counter |
| `accessLogCounter` | uint256 | Auto-incrementing access log counter |
| `ehrRecords` | mapping(uint256 => EHRRecord) | Record ID to EHR record mapping |
| `patientRecords` | mapping(address => uint256[]) | Patient address to record IDs |
| `consents` | mapping(address => mapping(address => ConsentRecord)) | Patient-Doctor consent mapping |
| `patientConsentedDoctors` | mapping(address => address[]) | Patient's consented doctors list |
| `doctorConsentedPatients` | mapping(address => address[]) | Doctor's consented patients list |
| `accessLogs` | mapping(uint256 => AccessLog) | Access log ID to log details |
| `patientAccessLogs` | mapping(address => uint256[]) | Patient to access log IDs |

### **Constructor Parameters**
```solidity
constructor(address _admin)
```
- `_admin`: Initial admin address

### **Key Functions**

#### **EHR Management**
1. **uploadEHR**(address patientAddress, string dataHash, string recordType)
   - Upload new EHR record
   - Access: Doctor (with consent) or Patient (own records)
   - Validations:
     - Valid patient address
     - Data hash not empty
     - Record type specified
     - Doctor must have active consent
   - Emits: `EHRUploaded` event

2. **accessEHR**(uint256 recordId, string action) → string dataHash
   - Access EHR record and get data hash
   - Access: Patient (own records), Doctor (with consent), Admin
   - Logs access for audit trail
   - Emits: `EHRAccessed` event

3. **updateEHRRecord**(uint256 recordId, string newDataHash)
   - Update EHR record data hash
   - Access: Original uploader or patient
   - Emits: `EHRRecordUpdated` event

4. **deactivateEHRRecord**(uint256 recordId)
   - Deactivate an EHR record
   - Access: Patient or Admin
   - Emits: `EHRRecordDeactivated` event

#### **Consent Management**
5. **grantConsent**(address doctor, string purpose)
   - Grant access consent to a doctor
   - Access: Patient only
   - Validations:
     - Valid doctor address
     - Doctor has DOCTOR_ROLE
     - Purpose specified
     - Consent not already granted
   - Emits: `ConsentGranted` event

6. **revokeConsent**(address doctor)
   - Revoke access consent from a doctor
   - Access: Patient only
   - Emits: `ConsentRevoked` event

#### **Query Functions**
7. **getEHRRecord**(uint256 recordId) → (recordId, patientAddress, dataHash, uploadedBy, timestamp, recordType, isActive)
   - Get EHR record details (with access control)

8. **getPatientRecords**(address patientAddress) → uint256[]
   - Get all record IDs for a patient

9. **getConsentStatus**(address patient, address doctor) → (patient, doctor, grantedTimestamp, revokedTimestamp, isActive, purpose)
   - Get consent status between patient and doctor

10. **getPatientConsentedDoctors**(address patient) → address[]
    - Get all doctors with consent from patient

11. **getDoctorConsentedPatients**(address doctor) → address[]
    - Get all patients who granted consent to doctor

12. **getPatientAccessLogs**(address patient) → uint256[]
    - Get all access log IDs for a patient

13. **getAccessLog**(uint256 logId) → (accessor, recordId, timestamp, action)
    - Get access log details

14. **getTotalRecords**() → uint256
    - Get total number of EHR records

15. **hasAccessToPatient**(address patient, address doctor) → bool
    - Check if doctor has active consent for patient

### **Events**
```solidity
event EHRUploaded(uint256 indexed recordId, address indexed patientAddress, address indexed uploadedBy, string recordType);
event ConsentGranted(address indexed patient, address indexed doctor, uint256 timestamp, string purpose);
event ConsentRevoked(address indexed patient, address indexed doctor, uint256 timestamp);
event EHRAccessed(uint256 indexed recordId, address indexed accessor, address indexed patient, string action);
event EHRRecordDeactivated(uint256 indexed recordId, address indexed deactivatedBy);
event EHRRecordUpdated(uint256 indexed recordId, string newDataHash, address indexed updatedBy);
```

### **Privacy Features**
- ✅ Consent-based access control
- ✅ Data stored as IPFS hashes (off-chain storage)
- ✅ Comprehensive access logging
- ✅ Patient can revoke consent anytime
- ✅ Admin oversight capability

---

## CONTRACT 4: OrganAllocation

### **Contract Information**
- **File**: `contracts/OrganAllocation.sol`
- **Inherits From**: `MedLinkAccessControl`
- **Depends On**: `DonorRegistry.sol`
- **Deployed Independently**: Yes
- **License**: MIT

### **Purpose**
Manages the complete organ allocation process including patient requests, donor-patient matching with compatibility scoring, admin approval workflow, and allocation completion.

### **Enumerations**
```solidity
enum Urgency { LOW, MEDIUM, HIGH, CRITICAL }
enum AllocationStatus { PENDING, MATCHED, APPROVED, COMPLETED, CANCELLED }
```

### **Structs**
```solidity
struct OrganRequest {
    uint256 id;
    address patientAddress;
    DonorRegistry.OrganType organType;
    Urgency urgency;
    DonorRegistry.BloodType bloodType;
    uint256 matchedDonorId;
    AllocationStatus status;
    uint256 requestTimestamp;
    uint256 matchTimestamp;
    uint256 approvalTimestamp;
    address approvedBy;
    string medicalNotes;
}

struct CompatibilityScore {
    uint256 donorId;
    uint256 score;
    bool isCompatible;
}
```

### **State Variables**
| Variable | Type | Description |
|----------|------|-------------|
| `requestCounter` | uint256 | Auto-incrementing request ID counter |
| `donorRegistry` | DonorRegistry | Reference to DonorRegistry contract |
| `organRequests` | mapping(uint256 => OrganRequest) | Request ID to organ request mapping |
| `patientRequests` | mapping(address => uint256[]) | Patient address to request IDs |
| `donorMatches` | mapping(uint256 => uint256[]) | Donor ID to matched request IDs |
| `requestsByOrgan` | mapping(OrganType => uint256[]) | Organ type to request IDs |
| `requestsByUrgency` | mapping(Urgency => uint256[]) | Urgency level to request IDs |
| `bloodCompatibility` | mapping(BloodType => mapping(BloodType => bool)) | Blood compatibility matrix |

### **Constructor Parameters**
```solidity
constructor(address _admin, address _donorRegistryAddress)
```
- `_admin`: Initial admin address
- `_donorRegistryAddress`: Address of deployed DonorRegistry contract

### **Blood Compatibility Matrix**
Initialized in constructor with medical compatibility rules:
- **O-**: Universal donor (compatible with all blood types)
- **O+**: Compatible with A+, B+, O+, AB+
- **A-**: Compatible with A-, A+, AB-, AB+
- **A+**: Compatible with A+, AB+
- **B-**: Compatible with B-, B+, AB-, AB+
- **B+**: Compatible with B+, AB+
- **AB-**: Compatible with AB-, AB+
- **AB+**: Only compatible with AB+ (universal recipient)

### **Key Functions**

#### **Request Management**
1. **createOrganRequest**(OrganType organType, Urgency urgency, BloodType bloodType, string medicalNotes)
   - Create new organ allocation request
   - Access: Patient only
   - Validations:
     - Medical notes required
   - Emits: `RequestCreated` event

2. **cancelAllocation**(uint256 requestId, string reason)
   - Cancel an organ request
   - Access: Patient or Admin
   - Cannot cancel completed/cancelled requests
   - Emits: `AllocationCancelled` event

#### **Matching & Allocation (Admin Functions)**
3. **findCompatibleDonors**(uint256 requestId) → CompatibilityScore[]
   - Find all compatible donors for a request
   - Returns array of donors with compatibility scores
   - Filters by:
     - Organ type match
     - Blood type compatibility
     - Active donor status

4. **matchDonorToRequest**(uint256 requestId, uint256 donorId)
   - Match a specific donor to a request
   - Access: Admin only
   - Validations:
     - Request in PENDING status
     - Donor has required organ
     - Blood types compatible
   - Status: PENDING → MATCHED
   - Emits: `OrganMatched`, `RequestStatusUpdated` events

5. **approveAllocation**(uint256 requestId)
   - Approve a matched allocation
   - Access: Admin only
   - Status: MATCHED → APPROVED
   - Emits: `AllocationApproved`, `RequestStatusUpdated` events

6. **completeAllocation**(uint256 requestId)
   - Mark allocation as completed (after transplant)
   - Access: Admin only
   - Status: APPROVED → COMPLETED
   - Emits: `AllocationCompleted`, `RequestStatusUpdated` events

#### **Compatibility Scoring Algorithm**
Internal function: **_calculateCompatibilityScore**(uint256 donorId, uint256 requestId) → uint256

**Scoring Logic:**
```
Base Score: 100 points

Blood Type Exact Match: +20 points
Age Factor:
  - Age ≤ 30: +15 points
  - Age 31-45: +10 points
  - Age 46-60: +5 points
  - Age > 60: +0 points

Urgency Factor:
  - CRITICAL: +25 points
  - HIGH: +15 points
  - MEDIUM: +10 points
  - LOW: +0 points

Maximum Possible Score: 160 points
```

#### **Query Functions**
7. **getOrganRequest**(uint256 requestId) → (id, patientAddress, organType, urgency, bloodType, matchedDonorId, status, requestTimestamp, matchTimestamp, medicalNotes)
   - Get complete organ request details

8. **getPatientRequests**(address patientAddress) → uint256[]
   - Get all request IDs for a patient

9. **getRequestsByOrgan**(OrganType organType) → uint256[]
   - Get all requests for specific organ type

10. **getRequestsByUrgency**(Urgency urgency) → uint256[]
    - Get all requests with specific urgency level

11. **getTotalRequests**() → uint256
    - Get total number of requests

12. **getDonorMatches**(uint256 donorId) → uint256[]
    - Get all requests matched to a donor

13. **isBloodTypeCompatible**(BloodType donorBloodType, BloodType recipientBloodType) → bool
    - Check blood type compatibility

### **Events**
```solidity
event RequestCreated(uint256 indexed requestId, address indexed patientAddress, DonorRegistry.OrganType organType, Urgency urgency);
event OrganMatched(uint256 indexed requestId, uint256 indexed donorId, uint256 compatibilityScore);
event AllocationApproved(uint256 indexed requestId, address indexed approvedBy, uint256 timestamp);
event AllocationCompleted(uint256 indexed requestId, uint256 indexed donorId, uint256 timestamp);
event AllocationCancelled(uint256 indexed requestId, address indexed cancelledBy, string reason);
event RequestStatusUpdated(uint256 indexed requestId, AllocationStatus oldStatus, AllocationStatus newStatus);
```

### **Allocation Workflow**
```
1. Patient creates organ request → Status: PENDING
2. Admin finds compatible donors → CompatibilityScore[] returned
3. Admin matches best donor → Status: MATCHED
4. Admin approves allocation → Status: APPROVED
5. Transplant surgery performed
6. Admin marks as completed → Status: COMPLETED
```

---

## CONTRACT 5: Migrations

### **Contract Information**
- **File**: `contracts/Migrations.sol`
- **Inherits From**: None
- **Deployed Independently**: Yes (for deployment tracking)
- **License**: MIT

### **Purpose**
Utility contract for tracking migration state during Truffle/Hardhat deployments. Helps manage versioned deployments and upgrades.

### **State Variables**
| Variable | Type | Visibility | Description |
|----------|------|------------|-------------|
| `owner` | address | public | Contract deployer address |
| `last_completed_migration` | uint | public | Last completed migration number |

### **Modifiers**
```solidity
modifier restricted() {
    require(msg.sender == owner, "This function is restricted to the contract's owner");
    _;
}
```

### **Key Functions**
1. **setCompleted**(uint completed)
   - Update the last completed migration number
   - Access: Owner only
   - Used by deployment scripts

### **Usage**
This contract is automatically deployed first and used by migration scripts to track which migrations have been executed. It prevents re-running migrations and maintains deployment state.

---

## CONTRACT INTERACTIONS

### **Interaction Diagram**

```
┌─────────────┐
│   Frontend  │
│ (React App) │
└──────┬──────┘
       │
       │ Ethers.js / Web3.js
       │
┌──────▼──────────────────────────────────────┐
│        Ethereum Blockchain (Ganache)        │
│                                             │
│  ┌────────────────────────────────────┐   │
│  │   MedLinkAccessControl Contract    │   │
│  │  - Role Management                 │   │
│  │  - Emergency Pause                 │   │
│  └────────────────────────────────────┘   │
│              ▲         ▲         ▲          │
│              │         │         │          │
│     ┌────────┴───┐   ┌┴────┐   ┌┴────────┐│
│     │            │   │     │   │         ││
│  ┌──▼──────┐ ┌──▼───────┐ ┌▼─────────┐  ││
│  │ Donor   │ │   EHR    │ │  Organ   │  ││
│  │Registry │ │ Registry │ │Allocation│  ││
│  │         │ │          │ │    │     │  ││
│  └─────────┘ └──────────┘ └────┼─────┘  ││
│                                 │         ││
│                                 │         ││
│                         ┌───────▼──────┐  ││
│                         │ DonorRegistry│  ││
│                         │  (Reference) │  ││
│                         └──────────────┘  ││
└───────────────────────────────────────────┘│
```

### **Contract Dependencies**

**OrganAllocation** depends on **DonorRegistry**:
- OrganAllocation stores DonorRegistry contract address
- Calls `getActiveDonorsByOrgan()` to find donors
- Calls `getDonor()` to verify donor details
- Validates blood compatibility before matching

**All Core Contracts** inherit from **MedLinkAccessControl**:
- Inherit role-based access modifiers
- Inherit pausable functionality
- Inherit reentrancy protection

### **Typical Transaction Flow**

**Example: Complete Organ Allocation Process**

1. **Admin grants roles** (MedLinkAccessControl)
   - `grantDoctorRole(doctorAddress)`
   - `grantPatientRole(patientAddress)`

2. **Donor registers** (DonorRegistry)
   - `registerDonor(name, age, bloodType, [KIDNEY], medicalHash)`
   - Status: PENDING

3. **Admin verifies donor** (DonorRegistry)
   - `verifyDonor(donorId)`
   - Status: VERIFIED

4. **Admin activates donor** (DonorRegistry)
   - `activateDonor(donorId)`
   - Status: ACTIVE

5. **Patient uploads EHR** (EHRRegistry)
   - `uploadEHR(patientAddress, ipfsHash, "lab_result")`

6. **Patient grants doctor consent** (EHRRegistry)
   - `grantConsent(doctorAddress, "Pre-transplant evaluation")`

7. **Doctor accesses EHR** (EHRRegistry)
   - `accessEHR(recordId, "view")`

8. **Patient creates organ request** (OrganAllocation)
   - `createOrganRequest(KIDNEY, HIGH, O_POS, "Medical notes")`
   - Status: PENDING

9. **Admin finds compatible donors** (OrganAllocation)
   - `findCompatibleDonors(requestId)`
   - Returns array of compatible donors with scores

10. **Admin matches donor** (OrganAllocation)
    - `matchDonorToRequest(requestId, donorId)`
    - Status: MATCHED

11. **Admin approves allocation** (OrganAllocation)
    - `approveAllocation(requestId)`
    - Status: APPROVED

12. **Surgery performed** (Off-chain)

13. **Admin completes allocation** (OrganAllocation)
    - `completeAllocation(requestId)`
    - Status: COMPLETED

---

## GAS OPTIMIZATION STRATEGIES

### **Implemented Optimizations**

1. **Indexed Events**
   - All major events use `indexed` parameters for efficient filtering
   - Example: `event DonorRegistered(uint256 indexed donorId, address indexed donorAddress, ...)`

2. **Storage Optimization**
   - Used `uint256` instead of smaller types to avoid packing overhead
   - Batch array operations to minimize SSTORE operations

3. **View Functions**
   - All read-only functions marked as `view` (no gas cost for external calls)
   - Complex queries done off-chain when possible

4. **Mappings Over Arrays**
   - Used mappings for O(1) lookups instead of array iterations
   - Example: `addressToDonorId` mapping for instant donor lookup

5. **Memory vs Storage**
   - Used `memory` for function parameters and temporary variables
   - Used `storage` only for persistent state updates

6. **Short-Circuit Validation**
   - Placed cheap validations before expensive ones
   - Example: Check zero address before calling external contract

### **Gas Cost Estimates** (Approximate)

| Operation | Gas Cost |
|-----------|----------|
| Deploy MedLinkAccessControl | ~2,000,000 |
| Deploy DonorRegistry | ~3,500,000 |
| Deploy EHRRegistry | ~4,200,000 |
| Deploy OrganAllocation | ~3,800,000 |
| Register Donor | ~150,000 - 200,000 |
| Verify Donor | ~50,000 - 80,000 |
| Upload EHR | ~120,000 - 180,000 |
| Grant Consent | ~80,000 - 120,000 |
| Create Organ Request | ~150,000 - 200,000 |
| Match Donor to Request | ~100,000 - 150,000 |
| Approve Allocation | ~50,000 - 80,000 |

---

## SECURITY FEATURES

### **1. Access Control**
- ✅ OpenZeppelin's AccessControl for role management
- ✅ Role-based function restrictions (onlyAdmin, onlyDoctor, onlyPatient)
- ✅ Hierarchical admin structure
- ✅ Cannot revoke own admin role

### **2. Reentrancy Protection**
- ✅ OpenZeppelin's ReentrancyGuard on all state-changing functions
- ✅ `nonReentrant` modifier prevents recursive calls

### **3. Pausable Contracts**
- ✅ Emergency pause functionality
- ✅ Admin can halt all operations during security incidents
- ✅ All public functions protected with `whenNotPaused`

### **4. Input Validation**
- ✅ Zero address checks on all address parameters
- ✅ Range validation (age 18-70 for donors)
- ✅ Non-empty string validation
- ✅ Array length checks

### **5. Integer Overflow Protection**
- ✅ Solidity 0.8.x has built-in overflow/underflow protection
- ✅ No need for SafeMath library

### **6. Privacy Protection**
- ✅ EHR data stored as IPFS hashes (off-chain storage)
- ✅ Consent-based access control
- ✅ Comprehensive access logging

### **7. Event Logging**
- ✅ All critical operations emit events
- ✅ Indexed parameters for efficient filtering
- ✅ Audit trail for compliance

### **8. Status Validation**
- ✅ State machine pattern for donor/request status
- ✅ Cannot skip status transitions
- ✅ Cannot modify completed/cancelled records

### **9. Gas Limit Protection**
- ✅ Avoided unbounded loops in public functions
- ✅ Pagination support for large data sets
- ✅ Off-chain computation for complex queries

### **10. External Call Safety**
- ✅ Verified contract addresses in constructor
- ✅ Checks-Effects-Interactions pattern
- ✅ No delegate calls to untrusted contracts

---

## SUMMARY TABLE

| # | Contract Name | Category | Functions | LOC | Depends On | Gas (Deploy) |
|---|--------------|----------|-----------|-----|------------|--------------|
| 1 | MedLinkAccessControl | Access Control | 14 | 218 | OpenZeppelin (AccessControl, Pausable, ReentrancyGuard) | ~2,000,000 |
| 2 | DonorRegistry | Donor Management | 12 | 342 | MedLinkAccessControl | ~3,500,000 |
| 3 | EHRRegistry | Health Records | 15 | 518 | MedLinkAccessControl | ~4,200,000 |
| 4 | OrganAllocation | Organ Matching | 13 | 467 | MedLinkAccessControl, DonorRegistry | ~3,800,000 |
| 5 | Migrations | Deployment Utility | 1 | 17 | None | ~200,000 |
| **TOTAL** | **5 Contracts** | **5 Categories** | **55 Functions** | **1,562 LOC** | - | **~13,700,000** |

---

## ADDITIONAL NOTES

### **OpenZeppelin Imports**
All contracts use battle-tested OpenZeppelin libraries for security:
- `@openzeppelin/contracts/access/AccessControl.sol` - Role-based access control
- `@openzeppelin/contracts/security/Pausable.sol` - Emergency stop mechanism
- `@openzeppelin/contracts/security/ReentrancyGuard.sol` - Reentrancy attack prevention

### **Deployment Order**
1. Deploy **Migrations** (optional, for Truffle/Hardhat)
2. Deploy **MedLinkAccessControl** (or deploy with first contract)
3. Deploy **DonorRegistry**
4. Deploy **EHRRegistry**
5. Deploy **OrganAllocation** (requires DonorRegistry address)

### **Testing Framework**
- Hardhat / Truffle for local testing
- Ganache for local blockchain
- Mocha/Chai for test assertions
- Coverage: Aim for >90% code coverage

### **Upgrade Strategy**
Current contracts are **not upgradeable**. For future upgrades:
- Consider OpenZeppelin's Transparent Proxy pattern
- Implement diamond pattern for modularity
- Plan data migration strategy

---

**END OF SMART CONTRACTS DOCUMENTATION**
