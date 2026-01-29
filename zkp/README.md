# Zero-Knowledge Proof System for Organ Transplant Eligibility

This directory contains the Zero-Knowledge Proof (ZKP) implementation for privacy-preserving organ transplant eligibility verification.

## 🔐 Overview

The ZKP system allows patients to prove their eligibility for organ transplants without revealing sensitive medical information on the blockchain. This is achieved using cryptographic proofs that can verify conditions without exposing the underlying data.

## 🏗️ Architecture

### Components

1. **Circuit (`circuits/eligibility.circom`)**
   - Circom circuit that verifies eligibility criteria
   - Checks: age range, blood type compatibility, physical health (BMI), medical conditions
   - Generates cryptographic proof using Groth16 protocol

2. **Backend Service (`backend/src/services/zkpService.ts`)**
   - Proof generation logic
   - Eligibility verification
   - Blood type compatibility matrix
   - Medical condition encoding

3. **Backend API (`backend/src/routes/zkp.ts`)**
   - `/api/zkp/generate-eligibility-proof` - Generate ZK proof
   - `/api/zkp/verify-eligibility-proof` - Verify ZK proof
   - `/api/zkp/check-eligibility` - Get eligibility report (admin)

4. **Frontend UI (`frontend/src/pages/dashboard/patient/ZKPEligibilityPage.tsx`)**
   - User-friendly interface for proof generation
   - Private input form (age, blood type, weight, height, conditions)
   - Real-time eligibility checking
   - Proof visualization and export

## 📋 Eligibility Criteria

### Age Requirements
- Minimum: 18 years
- Maximum: 75 years

### Physical Requirements
- Weight: 40-150 kg
- Height: 140-220 cm
- BMI: 16-40

### Blood Type Compatibility
The system uses a compatibility matrix to verify blood type matching:
- O- (universal donor): Compatible with all types
- AB+ (universal recipient): Can receive from all types
- Full compatibility matrix implemented in service

### Disqualifying Medical Conditions
The following conditions disqualify a patient:
- Active cancer
- HIV positive
- Active infection
- Severe heart disease
- Uncontrolled diabetes
- Advanced kidney disease
- Severe lung disease
- Active substance abuse

## 🔧 Setup (Future Production Use)

### Prerequisites
```bash
npm install -g circom snarkjs
```

### Compilation Steps

1. **Install Dependencies**
   ```bash
   cd zkp
   npm install
   ```

2. **Download Powers of Tau**
   ```bash
   # Download pot12_final.ptau (for circuits with up to 2^12 constraints)
   wget https://hermez.s3-eu-west-1.amazonaws.com/powersOfTau28_hez_final_12.ptau
   mv powersOfTau28_hez_final_12.ptau pot12_final.ptau
   ```

3. **Compile Circuit**
   ```bash
   npm run compile
   # Generates: eligibility.r1cs, eligibility.wasm, eligibility.sym
   ```

4. **Trusted Setup**
   ```bash
   npm run setup
   # Generates initial proving and verification keys
   ```

5. **Contribute to Ceremony**
   ```bash
   npm run contribute
   # Adds entropy to the trusted setup
   ```

6. **Export Verification Key**
   ```bash
   npm run export-vkey
   # Creates verification_key.json
   ```

7. **Generate Solidity Verifier**
   ```bash
   npm run export-solidity
   # Creates EligibilityVerifier.sol smart contract
   ```

## 🔐 How It Works

### Proof Generation Flow

1. **Patient Input**
   - Patient enters private medical data (age, blood type, weight, height, medical conditions)
   - Data never leaves the patient's browser in plain text

2. **Circuit Computation**
   - Circuit verifies all eligibility criteria
   - Generates Poseidon hash commitment of private inputs
   - Creates cryptographic proof (π) using Groth16

3. **Public Output**
   - Eligible: 0 or 1 (boolean)
   - Commitment: Hash of private inputs
   - Proof can be verified without revealing private inputs

4. **Verification**
   - Anyone can verify the proof using the verification key
   - Verifier learns only eligibility status, not actual medical data
   - Commitment binds the proof to specific inputs

### Cryptographic Primitives

- **Proof System**: Groth16 (zk-SNARK)
- **Curve**: BN128 (Barreto-Naehrig)
- **Hash Function**: Poseidon (ZK-friendly)
- **Arithmetic**: Finite field arithmetic

## 📊 Current Implementation Status

### ✅ Completed
- Circuit design (eligibility.circom)
- Backend service (zkpService.ts)
- API endpoints (zkp.ts)
- Frontend UI (ZKPEligibilityPage.tsx)
- Blood type compatibility logic
- Medical condition encoding
- Eligibility report generation

### 🚧 Simplified for Demo
The current implementation uses a **simplified proof generation** for demonstration purposes:
- Real eligibility checks are performed
- Mock proofs are generated (not actual zk-SNARKs)
- All verification logic is in place
- Can be upgraded to real circuit-based proofs

### 🎯 Production Upgrade Path
To use real zk-SNARKs in production:
1. Compile the circuit (steps above)
2. Replace mock proof generation in `zkpService.ts` with:
   ```typescript
   const snarkjs = require('snarkjs');
   const { proof, publicSignals } = await snarkjs.groth16.fullProve(
     inputs,
     'circuits/eligibility.wasm',
     'circuits/eligibility.zkey'
   );
   ```
3. Deploy verifier contract to blockchain
4. Integrate on-chain verification

## 🔒 Security Considerations

### Privacy Guarantees
- **Zero-Knowledge**: Proof reveals nothing about private inputs
- **Soundness**: Invalid proofs cannot be forged (assuming trusted setup)
- **Completeness**: Valid inputs always produce valid proofs

### Trusted Setup
- Current demo uses simplified proofs
- Production requires proper trusted setup ceremony
- Multiple participants contribute randomness
- Ceremony only needs to be done once per circuit

### Commitment Scheme
- Poseidon hash binds proof to specific inputs
- Prevents proof reuse with different data
- Enables proof auditing if needed

## 🧪 Testing

### Manual Testing
1. Navigate to ZK Proof Eligibility page
2. Enter test data:
   - Eligible: Age 30, A+, 70kg, 170cm, no conditions
   - Ineligible: Age 80 (too old)
   - Ineligible: Active cancer in conditions
3. Generate proof and verify output

### API Testing
```bash
# Check eligibility
curl -X POST http://localhost:5000/api/zkp/check-eligibility \
  -H "Content-Type: application/json" \
  -d '{
    "age": 30,
    "bloodType": "A_POS",
    "weight": 70,
    "height": 170,
    "medicalConditions": [],
    "organType": "KIDNEY",
    "requiredBloodType": "A_POS"
  }'

# Generate proof
curl -X POST http://localhost:5000/api/zkp/generate-eligibility-proof \
  -H "Content-Type: application/json" \
  -d '{
    "age": 30,
    "bloodType": "A_POS",
    "weight": 70,
    "height": 170,
    "medicalConditions": [],
    "organType": "KIDNEY",
    "requiredBloodType": "A_POS"
  }'
```

## 📚 Resources

- [Circom Documentation](https://docs.circom.io/)
- [SnarkJS Documentation](https://github.com/iden3/snarkjs)
- [Groth16 Paper](https://eprint.iacr.org/2016/260.pdf)
- [Poseidon Hash](https://www.poseidon-hash.info/)
- [Zero-Knowledge Proofs: An illustrated primer](https://blog.cryptographyengineering.com/2014/11/27/zero-knowledge-proofs-illustrated-primer/)

## 🚀 Future Enhancements

1. **On-Chain Verification**
   - Deploy Solidity verifier contract
   - Verify proofs on blockchain
   - Store commitment hashes on-chain

2. **Batch Proofs**
   - Verify multiple eligibility criteria in single proof
   - Reduce gas costs

3. **Recursive Proofs**
   - Compose multiple proofs
   - Enable complex eligibility logic

4. **Mobile Support**
   - Proof generation in mobile apps
   - QR code proof sharing

5. **Proof Caching**
   - Store generated proofs
   - Reuse for multiple requests
   - Expiry mechanism

## 📝 License

This ZKP implementation is part of the MedLink Organ Donation Platform.
