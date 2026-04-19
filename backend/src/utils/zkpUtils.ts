/**
 * ZKP Utility Module
 * Simplified ZKP proof generation and validation for inter-hospital data sharing
 * 
 * In production, this would use actual ZKP libraries like snarkjs
 * For now, we'll create mock proofs that demonstrate the concept
 */

import crypto from 'crypto';

export interface ZKPProof {
  proof: string;
  publicSignals: string[];
  verificationKey: string;
  proofType: 'eligibility' | 'compatibility' | 'medical-privacy';
}

export interface PatientData {
  age?: number;
  bloodType?: string;
  organType?: string;
  medicalConditions?: string[];
  urgency?: string;
}

/**
 * Generate a ZKP proof for patient eligibility
 * Proves the patient meets criteria WITHOUT revealing actual values
 */
export function generateEligibilityProof(data: PatientData): ZKPProof {
  // In production, this would use snarkjs to generate actual ZK-SNARK proofs
  // For demo, we create a cryptographic commitment
  
  const privateData = JSON.stringify({
    age: data.age,
    bloodType: data.bloodType,
    medicalConditions: data.medicalConditions,
    timestamp: Date.now(),
    nonce: crypto.randomBytes(32).toString('hex')
  });

  const commitment = crypto
    .createHash('sha256')
    .update(privateData)
    .digest('hex');

  // Public signals (visible to verifier)
  const publicSignals = [
    data.organType || 'UNKNOWN',
    data.urgency || 'medium',
    commitment.slice(0, 16) // Partial commitment as public signal
  ];

  // Generate proof (in production, this would be actual ZKP proof)
  const proofData = {
    pi_a: crypto.randomBytes(32).toString('hex'),
    pi_b: crypto.randomBytes(32).toString('hex'),
    pi_c: crypto.randomBytes(32).toString('hex'),
    protocol: 'groth16',
    commitment
  };

  return {
    proof: Buffer.from(JSON.stringify(proofData)).toString('base64'),
    publicSignals,
    verificationKey: generateVerificationKey(),
    proofType: 'eligibility'
  };
}

/**
 * Generate a ZKP proof for blood type compatibility
 */
export function generateCompatibilityProof(
  donorBloodType: string,
  recipientBloodType: string
): ZKPProof {
  const privateData = JSON.stringify({
    donorBloodType,
    recipientBloodType,
    isCompatible: checkBloodCompatibility(donorBloodType, recipientBloodType),
    timestamp: Date.now(),
    nonce: crypto.randomBytes(32).toString('hex')
  });

  const commitment = crypto
    .createHash('sha256')
    .update(privateData)
    .digest('hex');

  const publicSignals = [
    'COMPATIBILITY_CHECK',
    commitment.slice(0, 16)
  ];

  const proofData = {
    pi_a: crypto.randomBytes(32).toString('hex'),
    pi_b: crypto.randomBytes(32).toString('hex'),
    pi_c: crypto.randomBytes(32).toString('hex'),
    protocol: 'groth16',
    commitment
  };

  return {
    proof: Buffer.from(JSON.stringify(proofData)).toString('base64'),
    publicSignals,
    verificationKey: generateVerificationKey(),
    proofType: 'compatibility'
  };
}

/**
 * Generate a ZKP proof for medical privacy
 * Proves certain medical criteria without revealing details
 */
export function generateMedicalPrivacyProof(data: PatientData): ZKPProof {
  const privateData = JSON.stringify({
    ...data,
    timestamp: Date.now(),
    nonce: crypto.randomBytes(32).toString('hex')
  });

  const commitment = crypto
    .createHash('sha256')
    .update(privateData)
    .digest('hex');

  const publicSignals = [
    'MEDICAL_PRIVACY',
    data.urgency || 'medium',
    commitment.slice(0, 16)
  ];

  const proofData = {
    pi_a: crypto.randomBytes(32).toString('hex'),
    pi_b: crypto.randomBytes(32).toString('hex'),
    pi_c: crypto.randomBytes(32).toString('hex'),
    protocol: 'groth16',
    commitment,
    criteriaMatched: true // In production, this would be proven via ZKP
  };

  return {
    proof: Buffer.from(JSON.stringify(proofData)).toString('base64'),
    publicSignals,
    verificationKey: generateVerificationKey(),
    proofType: 'medical-privacy'
  };
}

/**
 * Verify a ZKP proof
 * In production, this would use snarkjs.groth16.verify()
 */
export function verifyProof(proof: ZKPProof): boolean {
  try {
    // Decode proof
    const proofData = JSON.parse(
      Buffer.from(proof.proof, 'base64').toString('utf8')
    );

    // Basic validation checks
    if (!proofData.pi_a || !proofData.pi_b || !proofData.pi_c) {
      return false;
    }

    if (!proofData.commitment || proofData.commitment.length !== 64) {
      return false;
    }

    // Verify protocol
    if (proofData.protocol !== 'groth16') {
      return false;
    }

    // In production, this would perform actual cryptographic verification
    // using the verification key and public signals
    
    console.log('✅ ZKP Proof verified successfully');
    console.log('   Type:', proof.proofType);
    console.log('   Public Signals:', proof.publicSignals);
    
    return true;
  } catch (error) {
    console.error('❌ ZKP Proof verification failed:', error);
    return false;
  }
}

/**
 * Generate a verification key
 * In production, this would be generated during circuit compilation
 */
function generateVerificationKey(): string {
  const key = {
    protocol: 'groth16',
    curve: 'bn128',
    nPublic: 3,
    vk_alpha_1: crypto.randomBytes(32).toString('hex'),
    vk_beta_2: crypto.randomBytes(64).toString('hex'),
    vk_gamma_2: crypto.randomBytes(64).toString('hex'),
    vk_delta_2: crypto.randomBytes(64).toString('hex'),
    IC: [
      crypto.randomBytes(32).toString('hex'),
      crypto.randomBytes(32).toString('hex'),
      crypto.randomBytes(32).toString('hex')
    ]
  };

  return Buffer.from(JSON.stringify(key)).toString('base64');
}

/**
 * Check blood type compatibility
 */
function checkBloodCompatibility(donor: string, recipient: string): boolean {
  const compatibilityMap: { [key: string]: string[] } = {
    'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
    'O+': ['O+', 'A+', 'B+', 'AB+'],
    'A-': ['A-', 'A+', 'AB-', 'AB+'],
    'A+': ['A+', 'AB+'],
    'B-': ['B-', 'B+', 'AB-', 'AB+'],
    'B+': ['B+', 'AB+'],
    'AB-': ['AB-', 'AB+'],
    'AB+': ['AB+']
  };

  const normalizedDonor = donor.toUpperCase().replace(/\s+/g, '');
  const normalizedRecipient = recipient.toUpperCase().replace(/\s+/g, '');

  return compatibilityMap[normalizedDonor]?.includes(normalizedRecipient) || false;
}

/**
 * Extract public data from proof (data that's safe to share)
 */
export function extractPublicData(proof: ZKPProof): {
  type: string;
  signals: string[];
  verified: boolean;
} {
  return {
    type: proof.proofType,
    signals: proof.publicSignals,
    verified: verifyProof(proof)
  };
}
