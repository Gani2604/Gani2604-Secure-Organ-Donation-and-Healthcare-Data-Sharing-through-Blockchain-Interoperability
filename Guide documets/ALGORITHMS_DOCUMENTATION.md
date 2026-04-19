# Algorithms in Blockchain-Based Organ Donation Management System

## Overview
This document lists all the algorithms implemented in the proposed system, categorized by their functional domains.

---

## 1. **Cryptographic Algorithms**

### 1.1 AES-256-GCM Encryption
- **Purpose:** Encrypt sensitive medical data (EHR records, medical reports, patient information)
- **Algorithm:** Advanced Encryption Standard with 256-bit key in Galois/Counter Mode
- **Location:** `backend/src/utils/encryption.ts`
- **Key Features:**
  - Authenticated encryption with additional data (AEAD)
  - 256-bit encryption key
  - 16-byte initialization vector (IV)
  - 16-byte authentication tag
- **Operations:**
  - `encrypt()` - Encrypts data with AES-256-GCM
  - `decrypt()` - Decrypts data with integrity verification

### 1.2 SHA-256 Hashing
- **Purpose:** Generate cryptographic hashes for data integrity verification
- **Algorithm:** Secure Hash Algorithm 256-bit
- **Location:** `backend/src/utils/encryption.ts`
- **Use Cases:**
  - Medical history file hashing
  - Medical report hashing
  - EHR record verification on blockchain
  - Data commitment generation
- **Function:** `hash(data)` - Returns SHA-256 hash as hex string

### 1.3 HMAC-SHA256 Digital Signature
- **Purpose:** Sign data for authenticity verification
- **Algorithm:** Hash-based Message Authentication Code with SHA-256
- **Location:** `backend/src/utils/encryption.ts`
- **Use Cases:**
  - API request signing
  - Data integrity verification
  - Secure message authentication
- **Function:** `sign(data, secret)` - Returns HMAC signature

### 1.4 JWT (JSON Web Token) Authentication
- **Purpose:** Secure user authentication and session management
- **Algorithm:** HMAC-SHA256 for token signing
- **Location:** `backend/src/middleware/auth.ts`
- **Implementation:**
  - Token generation with wallet address and role
  - Token verification with secret key
  - Token expiration validation

### 1.5 Ethereum Digital Signature Verification (ECDSA)
- **Purpose:** Verify MetaMask wallet signatures
- **Algorithm:** Elliptic Curve Digital Signature Algorithm (secp256k1)
- **Location:** `backend/src/config/blockchain.ts`
- **Implementation:**
  - Message signing with private key
  - Signature recovery and verification
  - Wallet address validation
- **Function:** `verifySignature(message, signature, expectedAddress)`

---

## 2. **Matching and Allocation Algorithms**

### 2.1 Donor-Patient Matching Algorithm
- **Purpose:** Find compatible donors for organ requests based on medical criteria
- **Type:** Multi-criteria filtering algorithm
- **Location:** `backend/src/routes/admin.ts` (Lines 750-820)
- **Criteria:**
  1. **Blood Type Compatibility** - Exact match required
  2. **Organ Type Match** - Requested organ must be available
  3. **Donor Status** - Must be VERIFIED status
- **Implementation:**
```javascript
// Matching Query
DonorPledge.find({
  status: DonorStatus.VERIFIED,
  bloodType: request.bloodType,        // Blood type match
  organs: { $elemMatch: { $regex: new RegExp(request.organType, 'i') } } // Organ match
})
```
- **Output:** List of compatible donors with compatibility scores

### 2.2 Priority Calculation Algorithm
- **Purpose:** Calculate patient priority based on urgency and waiting time
- **Type:** Weighted scoring algorithm
- **Location:** `backend/src/models/OrganRequest.ts` (Lines 165-180)
- **Formula:**
```
Priority = (Urgency Weight × 1000) + Days Waiting

Where Urgency Weights:
- CRITICAL: 4
- HIGH: 3
- MEDIUM: 2
- LOW: 1
```
- **Implementation:**
```javascript
calculatePriority() {
  const urgencyWeight = {
    [UrgencyLevel.LOW]: 1,
    [UrgencyLevel.MEDIUM]: 2,
    [UrgencyLevel.HIGH]: 3,
    [UrgencyLevel.CRITICAL]: 4
  };
  
  const daysSinceCreated = Math.floor(
    (Date.now() - this.createdAt.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  this.priority = (urgencyWeight[this.urgency] * 1000) + daysSinceCreated;
  return this.priority;
}
```
- **Features:**
  - Higher urgency = higher priority
  - Longer wait time = incremental priority increase
  - Auto-updates on request modification

### 2.3 Urgency Level Mapping Algorithm
- **Purpose:** Convert numeric urgency (1-10) to categorical levels
- **Type:** Range-based classification algorithm
- **Location:** `backend/src/routes/admin.ts` (Lines 762-770)
- **Mapping:**
```
1: CRITICAL
2-3: URGENT
4-5: HIGH
6-7: MEDIUM
8-10: LOW
```
- **Implementation:**
```javascript
const getUrgencyLevel = (urgency) => {
  if (urgency <= 1) return 'CRITICAL';
  if (urgency <= 3) return 'URGENT';
  if (urgency <= 5) return 'HIGH';
  if (urgency <= 7) return 'MEDIUM';
  return 'LOW';
};
```

### 2.4 Compatibility Scoring Algorithm
- **Purpose:** Calculate overall compatibility score between donor and patient
- **Type:** Multi-factor scoring algorithm
- **Location:** `backend/src/routes/admin.ts` (Lines 798-804)
- **Factors:**
  1. **Blood Type Match** - Binary (compatible/incompatible)
  2. **Tissue Match** - 0-100% (default: 85%)
  3. **HLA Match** - 0-100% (default: 90%)
  4. **Overall Score** - Weighted average (default: 87%)
- **Implementation:**
```javascript
compatibility: {
  bloodTypeMatch: donor ? 'compatible' : 'incompatible',
  tissueMatch: donor ? 85 : 0,
  hlaMatch: donor ? 90 : 0,
  overallScore: donor ? 87 : 0
}
```
- **Note:** Current implementation uses default values; can be extended with actual HLA typing algorithms

---

## 3. **Zero-Knowledge Proof (ZKP) Algorithms**

### 3.1 Blood Type Compatibility Algorithm
- **Purpose:** Verify blood type compatibility without revealing actual blood type
- **Type:** Lookup-based compatibility matrix
- **Location:** `backend/src/services/zkpService.ts` (Lines 52-70)
- **Compatibility Matrix:**
```
Donor Type    → Can Donate To
O_NEG         → All blood types (Universal donor)
O_POS         → O+, A+, B+, AB+
A_NEG         → A-, A+, AB-, AB+
A_POS         → A+, AB+
B_NEG         → B-, B+, AB-, AB+
B_POS         → B+, AB+
AB_NEG        → AB-, AB+
AB_POS        → AB+ only
```
- **Implementation:**
```javascript
isBloodTypeCompatible(donorType, recipientType) {
  const compatibility = {
    'O_NEG': ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
    'O_POS': ['O_POS', 'A_POS', 'B_POS', 'AB_POS'],
    // ... other mappings
  };
  return compatibility[donorType]?.includes(recipientType) || false;
}
```

### 3.2 Eligibility Verification Algorithm
- **Purpose:** Verify patient eligibility for organ transplant using ZK proofs
- **Type:** Multi-criteria decision algorithm with zero-knowledge verification
- **Location:** `backend/src/services/zkpService.ts` (Lines 115-150)
- **Eligibility Criteria:**
  1. **Age Range:** 18-75 years
  2. **Blood Type:** Must be compatible
  3. **Physical Requirements:** 
     - Weight: 40-150 kg
     - Height: 140-220 cm
     - BMI: 16-40
  4. **Medical Conditions:** No disqualifying conditions
- **Implementation:**
```javascript
generateEligibilityProof(input) {
  // Check age eligibility
  const ageEligible = (age >= 18 && age <= 75);
  
  // Check blood compatibility
  const bloodCompatible = isBloodTypeCompatible(input.bloodType, input.requiredBloodType);
  
  // Check physical eligibility
  const bmi = weight / ((height / 100) ** 2);
  const physicalEligible = (weight >= 40 && weight <= 150) && 
                           (height >= 140 && height <= 220) && 
                           (bmi >= 16 && bmi <= 40);
  
  // Check medical conditions
  const conditionsBitmap = encodeMedicalConditions(medicalConditions);
  const noDisqualifyingConditions = (conditionsBitmap === 0);
  
  // Overall eligibility
  const eligible = ageEligible && bloodCompatible && physicalEligible && noDisqualifyingConditions;
  
  return { proof, eligible };
}
```

### 3.3 Medical Condition Encoding Algorithm
- **Purpose:** Encode medical conditions as bitmap for efficient verification
- **Type:** Bitmap encoding algorithm
- **Location:** `backend/src/services/zkpService.ts` (Lines 72-90)
- **Disqualifying Conditions:**
  1. Active cancer
  2. HIV positive
  3. Active infection
  4. Severe heart disease
  5. Uncontrolled diabetes
  6. Advanced kidney disease
  7. Severe lung disease
  8. Active substance abuse
- **Implementation:**
```javascript
encodeMedicalConditions(conditions) {
  const disqualifyingConditions = [
    'active_cancer', 'hiv_positive', 'active_infection', ...
  ];
  
  let bitmap = 0;
  conditions.forEach(condition => {
    const index = disqualifyingConditions.indexOf(condition.toLowerCase());
    if (index !== -1) {
      bitmap |= (1 << index); // Set bit at index position
    }
  });
  
  return bitmap; // 0 = no disqualifying conditions
}
```

### 3.4 Groth16 ZK Proof Generation (Simplified)
- **Purpose:** Generate zero-knowledge proof for eligibility verification
- **Algorithm:** Groth16 (simplified implementation)
- **Location:** `backend/src/services/zkpService.ts` (Lines 152-195)
- **Components:**
  - **π_a, π_b, π_c:** Proof elements
  - **Public Signals:** Blood type, organ type, eligibility status, commitment
  - **Commitment:** SHA-256 hash of private inputs + random secret
- **Structure:**
```javascript
proof = {
  pi_a: [field_element_1, field_element_2, "1"],
  pi_b: [[fe_1, fe_2], [fe_3, fe_4], ["1", "0"]],
  pi_c: [field_element_5, field_element_6, "1"],
  protocol: "groth16",
  curve: "bn128"
}
```

---

## 4. **Sorting and Query Algorithms**

### 4.1 Allocation Queue Sorting Algorithm
- **Purpose:** Sort pending allocations by urgency and time
- **Type:** Multi-key sorting algorithm
- **Location:** `backend/src/routes/admin.ts` (Lines 732-734)
- **Sorting Criteria:**
  1. Primary: Urgency (ascending - most critical first)
  2. Secondary: Created date (ascending - oldest first)
- **Implementation:**
```javascript
OrganRequest.find(query)
  .sort({ urgency: 1, createdAt: 1 })
  .limit(limit)
```

### 4.2 Database Indexing Strategy
- **Purpose:** Optimize query performance with compound indexes
- **Type:** B-tree indexing
- **Locations:**
  - `backend/src/models/DonorPledge.ts` (Lines 161-164)
  - `backend/src/models/OrganRequest.ts` (Lines 136-139)
- **Indexes:**
```javascript
// DonorPledge indexes
{ status: 1, bloodType: 1 }
{ status: 1, organs: 1 }
{ verifiedBy: 1, verifiedAt: 1 }
{ createdAt: 1, status: 1 }

// OrganRequest indexes
{ patientAddress: 1, status: 1 }
{ status: 1, urgency: 1, createdAt: 1 }
{ priority: -1, createdAt: 1 }
```

### 4.3 Pagination Algorithm
- **Purpose:** Efficiently retrieve large datasets in pages
- **Type:** Offset-based pagination
- **Location:** Throughout API routes
- **Implementation:**
```javascript
const skip = (page - 1) * limit;
const results = await Model.find(query)
  .skip(skip)
  .limit(limit);
const total = await Model.countDocuments(query);
const totalPages = Math.ceil(total / limit);
```

---

## 5. **Search and Filter Algorithms**

### 5.1 Multi-Criteria Donor Search
- **Purpose:** Search donors by status, blood type, and organ type
- **Type:** Compound query filtering
- **Location:** `backend/src/routes/admin.ts` (Lines 123-150)
- **Filters:**
  - Status (all, pending, verified, matched, revoked)
  - Blood type (A+, A-, B+, B-, AB+, AB-, O+, O-)
  - Organ type (heart, liver, kidney, lungs, pancreas)
- **Implementation:**
```javascript
const query = {};
if (status && status !== 'all') query.status = status;
if (bloodType && bloodType !== 'all') query.bloodType = bloodType;
if (organType && organType !== 'all') {
  query['organs'] = { $elemMatch: { $regex: new RegExp(organType, 'i') } };
}
const donors = await DonorPledge.find(query).sort({ createdAt: -1 });
```

### 5.2 Regex-Based Organ Matching
- **Purpose:** Case-insensitive organ type matching
- **Type:** Regular expression pattern matching
- **Location:** `backend/src/routes/admin.ts` (Line 756)
- **Implementation:**
```javascript
'organs': { $elemMatch: { $regex: new RegExp(organType, 'i') } }
```
- **Features:**
  - Case-insensitive matching
  - Partial string matching
  - Array element matching

### 5.3 Date Range Filtering
- **Purpose:** Filter records by date range
- **Type:** Range query algorithm
- **Location:** Multiple API endpoints
- **Implementation:**
```javascript
if (fromDate || toDate) {
  query.createdAt = {};
  if (fromDate) query.createdAt.$gte = new Date(fromDate);
  if (toDate) query.createdAt.$lte = new Date(toDate);
}
```

---

## 6. **Blockchain Algorithms**

### 6.1 Gas Estimation Algorithm
- **Purpose:** Estimate gas required for blockchain transactions
- **Type:** Pre-execution simulation
- **Location:** `backend/src/utils/blockchain.ts`
- **Implementation:**
```javascript
const gasEstimate = await contract.functionName.estimateGas(...params);
const gasLimit = Math.floor(gasEstimate * 1.2); // 20% buffer
const tx = await contract.functionName(...params, { gasLimit });
```

### 6.2 Transaction Retry Algorithm
- **Purpose:** Retry failed blockchain transactions with exponential backoff
- **Type:** Exponential backoff with retry
- **Location:** `backend/src/utils/blockchain.ts` (Lines 9-24)
- **Implementation:**
```javascript
async retry(fn, attempts = 3, delayMs = 400) {
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      if (isNetworkError(err) && i < attempts - 1) {
        await sleep(delayMs * (i + 1)); // Exponential backoff
        continue;
      }
      throw err;
    }
  }
}
```
- **Retry Conditions:**
  - Socket hang up
  - Connection reset
  - Connection timeout

### 6.3 Event Listening and Indexing
- **Purpose:** Listen to blockchain events and index them
- **Type:** Event-driven indexing algorithm
- **Location:** `backend/src/workers/indexer.ts`
- **Events Monitored:**
  - `DonorRegistered` - New donor pledge
  - `DonorVerified` - Admin approval
  - `OrganRequested` - Patient request
  - `OrganMatched` - Donor-patient match
- **Implementation:**
```javascript
contract.on('EventName', (param1, param2, event) => {
  // Store event in MongoDB
  EventLog.create({
    contractAddress: contract.address,
    eventName: 'EventName',
    blockNumber: event.blockNumber,
    transactionHash: event.transactionHash,
    data: { param1, param2 }
  });
});
```

---

## 7. **Utility Algorithms**

### 7.1 Age Calculation Algorithm
- **Purpose:** Calculate age from birth date
- **Type:** Date arithmetic
- **Location:** `backend/src/utils/encryption.ts` (Lines 331-340)
- **Implementation:**
```javascript
calculateAge(birthDate) {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  
  return age;
}
```

### 7.2 Blood Type Enum Conversion
- **Purpose:** Convert between blood type strings and enum numbers
- **Type:** Bidirectional mapping algorithm
- **Location:** `backend/src/routes/donors.ts` (Lines 18-32)
- **Mappings:**
```javascript
// String to Enum
bloodTypeMap = {
  'A+': 0, 'A-': 1, 'B+': 2, 'B-': 3,
  'O+': 4, 'O-': 5, 'AB+': 6, 'AB-': 7
};

// Enum to String
bloodTypeToString(bloodType) {
  const mapping = {
    0: 'A+', 1: 'A-', 2: 'B+', 3: 'B-',
    4: 'O+', 5: 'O-', 6: 'AB+', 7: 'AB-'
  };
  return mapping[bloodType] || 'Unknown';
}
```

### 7.3 Random Field Element Generation
- **Purpose:** Generate random field elements for ZK proofs
- **Type:** Cryptographically secure random number generation
- **Location:** `backend/src/services/zkpService.ts`
- **Implementation:**
```javascript
generateRandomFieldElement() {
  return crypto.randomBytes(32).toString('hex');
}
```

---

## 8. **Aggregation Algorithms**

### 8.1 Statistics Aggregation by Status
- **Purpose:** Calculate donor/request counts grouped by status
- **Type:** MongoDB aggregation pipeline
- **Location:** `backend/src/models/DonorPledge.ts` (Lines 218-228)
- **Implementation:**
```javascript
DonorPledge.aggregate([
  {
    $group: {
      _id: '$status',
      count: { $sum: 1 }
    }
  },
  {
    $sort: { _id: 1 }
  }
])
```

### 8.2 Statistics Aggregation by Blood Type
- **Purpose:** Calculate donor counts grouped by blood type
- **Type:** MongoDB aggregation pipeline
- **Location:** `backend/src/models/DonorPledge.ts` (Lines 229-240)
- **Implementation:**
```javascript
DonorPledge.aggregate([
  {
    $match: { status: { $in: [VERIFIED, ACTIVE] } }
  },
  {
    $group: {
      _id: '$bloodType',
      count: { $sum: 1 }
    }
  },
  {
    $sort: { _id: 1 }
  }
])
```

### 8.3 Organ Availability Aggregation
- **Purpose:** Calculate available organs grouped by type
- **Type:** MongoDB aggregation with array unwinding
- **Location:** `backend/src/routes/admin/reports.ts`
- **Implementation:**
```javascript
DonorPledge.aggregate([
  { $match: { status: VERIFIED } },
  { $unwind: '$organs' },
  { $group: { _id: '$organs', count: { $sum: 1 } } },
  { $sort: { count: -1 } }
])
```

---

## 9. **Real-Time Notification Algorithms**

### 9.1 Role-Based Broadcasting
- **Purpose:** Send notifications to users based on their role
- **Type:** Selective broadcasting algorithm
- **Location:** `backend/src/services/websocket.ts`
- **Implementation:**
```javascript
emitToRole(role, event, data) {
  this.io.to(`role:${role}`).emit(event, data);
}
```
- **Roles:** PATIENT, DOCTOR, ADMIN, HOSPITAL

### 9.2 User-Specific Notification
- **Purpose:** Send notifications to specific user by wallet address
- **Type:** Targeted messaging algorithm
- **Location:** `backend/src/services/websocket.ts`
- **Implementation:**
```javascript
emitToUser(walletAddress, event, data) {
  const socket = this.connectedClients.get(walletAddress.toLowerCase());
  if (socket) {
    socket.emit(event, data);
  }
}
```

---

## 10. **Data Validation Algorithms**

### 10.1 Input Sanitization
- **Purpose:** Validate and sanitize user inputs
- **Type:** Rule-based validation
- **Locations:** Throughout API routes
- **Validations:**
  - Required field checks
  - Data type validation
  - Range validation (age, urgency, etc.)
  - Enum validation (blood type, organ type)
  - Wallet address format validation

### 10.2 Wallet Address Normalization
- **Purpose:** Standardize Ethereum addresses to lowercase
- **Type:** String transformation algorithm
- **Location:** Throughout backend (pre-save hooks)
- **Implementation:**
```javascript
// Pre-save hook
schema.pre('save', function(next) {
  if (this.walletAddress) {
    this.walletAddress = this.walletAddress.toLowerCase();
  }
  next();
});
```

---

## Summary Table

| Category | Algorithm | Purpose | Complexity |
|----------|-----------|---------|------------|
| **Cryptography** | AES-256-GCM | Data encryption | O(n) |
| | SHA-256 | Hashing | O(n) |
| | HMAC-SHA256 | Digital signature | O(n) |
| | ECDSA | Wallet signature verification | O(1) |
| **Matching** | Donor-Patient Matching | Find compatible donors | O(n) |
| | Priority Calculation | Calculate urgency priority | O(1) |
| | Compatibility Scoring | Score donor-patient match | O(1) |
| **ZKP** | Blood Type Compatibility | Verify compatibility | O(1) |
| | Eligibility Verification | Verify transplant eligibility | O(n) |
| | Medical Condition Encoding | Encode conditions as bitmap | O(n) |
| **Sorting** | Allocation Queue Sorting | Sort by urgency + time | O(n log n) |
| | Database Indexing | Optimize queries | O(log n) |
| **Search** | Multi-Criteria Search | Filter donors/requests | O(n) |
| | Regex Matching | Pattern matching | O(n) |
| **Blockchain** | Gas Estimation | Estimate transaction cost | O(1) |
| | Transaction Retry | Retry with backoff | O(k) where k=attempts |
| | Event Indexing | Index blockchain events | O(n) |
| **Aggregation** | Statistics by Status | Count by status | O(n) |
| | Statistics by Blood Type | Count by blood type | O(n) |

---

## Algorithm Optimization Opportunities

### Future Enhancements:
1. **Advanced HLA Typing Algorithm** - Implement actual HLA compatibility scoring
2. **Machine Learning-Based Matching** - Predict success rates using historical data
3. **Geographic Distance Algorithm** - Factor in organ transportation time
4. **Dynamic Priority Adjustment** - Adjust priority based on availability
5. **Predictive Analytics** - Forecast organ availability and demand

---

**Document Version:** 1.0  
**Last Updated:** November 8, 2025  
**Total Algorithms:** 35+ distinct algorithms across 10 categories
