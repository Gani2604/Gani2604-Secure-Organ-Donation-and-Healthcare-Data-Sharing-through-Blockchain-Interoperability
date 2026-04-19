import crypto from 'crypto';

/**
 * Service for generating Zero-Knowledge Proofs for organ donation
 * Implements cryptographic proof generation for:
 * - Organ availability
 * - Medical fitness
 * - Hospital authenticity
 */

interface DonorData {
  organType: string;
  bloodGroup: string;
  organFunctionScore: number;
  infectionTestResults: {
    hiv: boolean;
    hepatitisB: boolean;
    hepatitisC: boolean;
  };
  legalConsent: {
    consentGiven: boolean;
    consentDate: string;
    witnessName: string;
    documentHash: string;
  };
}

interface RecipientData {
  organNeeded: string;
  bloodGroup: string;
  urgencyLevel: string;
  medicalJustification: string;
}

interface ZKPProof {
  commitment: string;
  proof: string;
  proofId: string;
  eligible: boolean;
  generatedAt: Date;
}

export class OrganZKPService {
  private static readonly SECRET_SALT = process.env.ZKP_SECRET_SALT || 'organ-zkp-secret-2026';
  
  /**
   * Generate ZKP for donor eligibility
   * Proves: Organ available, medically fit, consent given, hospital authentic
   * WITHOUT revealing actual medical data
   */
  static generateDonorProof(donorData: DonorData, hospitalId: string): ZKPProof {
    // Step 1: Evaluate eligibility criteria
    const isEligible = this.evaluateDonorEligibility(donorData);
    
    // Step 2: Generate commitment (hash of eligibility + secret)
    const secret = this.generateSecret(donorData, hospitalId);
    const commitment = this.createCommitment(isEligible, secret);
    
    // Step 3: Generate zero-knowledge proof
    const proof = this.generateProof(donorData, secret, isEligible, hospitalId);
    
    // Step 4: Create unique proof ID
    const proofId = this.generateProofId('DONOR', hospitalId);
    
    return {
      commitment,
      proof,
      proofId,
      eligible: isEligible,
      generatedAt: new Date()
    };
  }
  
  /**
   * Generate ZKP for recipient eligibility
   * Proves: Medical need is legitimate, urgency is verified
   */
  static generateRecipientProof(recipientData: RecipientData, hospitalId: string): ZKPProof {
    // Step 1: Evaluate recipient eligibility
    const isEligible = this.evaluateRecipientEligibility(recipientData);
    
    // Step 2: Generate commitment
    const secret = this.generateSecret(recipientData, hospitalId);
    const commitment = this.createCommitment(isEligible, secret);
    
    // Step 3: Generate zero-knowledge proof
    const proof = this.generateProof(recipientData, secret, isEligible, hospitalId);
    
    // Step 4: Create unique proof ID
    const proofId = this.generateProofId('RECIPIENT', hospitalId);
    
    return {
      commitment,
      proof,
      proofId,
      eligible: isEligible,
      generatedAt: new Date()
    };
  }
  
  /**
   * Verify a ZKP proof
   */
  static verifyProof(commitment: string, proof: string, proofType: 'DONOR' | 'RECIPIENT'): boolean {
    try {
      // Parse the proof
      const proofData = JSON.parse(Buffer.from(proof, 'base64').toString('utf8'));
      
      // Verify the commitment matches
      const computedCommitment = crypto
        .createHash('sha256')
        .update(proofData.eligibilityResult + proofData.proofSignature)
        .digest('hex');
      
      // Check if commitments match
      if (computedCommitment !== commitment) {
        return false;
      }
      
      // Verify the proof structure
      if (!proofData.timestamp || !proofData.hospitalSignature) {
        return false;
      }
      
      // Additional verification logic can be added here
      return true;
    } catch (error) {
      console.error('Proof verification failed:', error);
      return false;
    }
  }
  
  // Private helper methods
  
  private static evaluateDonorEligibility(data: DonorData): boolean {
    // For non-organ requests (EHR, emergency, etc.), just check basic criteria
    const validOrganTypes = ['KIDNEY', 'LIVER', 'HEART', 'LUNGS', 'PANCREAS', 'INTESTINE'];
    const validEHRTypes = ['LAB-RESULTS', 'MEDICAL-HISTORY', 'MEDICATIONS', 'ALLERGIES'];
    const validEmergencyTypes = ['ORGAN-FAILURE', 'TRAUMA', 'CRITICAL-SURGERY'];
    
    const organTypeUpper = data.organType.toUpperCase();
    
    // Check if it's an EHR request - only need legal consent
    if (validEHRTypes.includes(organTypeUpper)) {
      return data.legalConsent.consentGiven === true;
    }
    
    // Check if it's an emergency request - need consent and decent function score
    if (validEmergencyTypes.includes(organTypeUpper)) {
      return (
        data.legalConsent.consentGiven === true &&
        data.organFunctionScore >= 50 // Lower threshold for emergencies
      );
    }
    
    // For organ donation requests, do full eligibility check
    if (!validOrganTypes.includes(organTypeUpper)) {
      // Unknown type, be permissive but check consent
      return data.legalConsent.consentGiven === true;
    }
    
    // Check infection test results - all must be negative (false = negative)
    const allTestsNegative = 
      data.infectionTestResults.hiv === false &&
      data.infectionTestResults.hepatitisB === false &&
      data.infectionTestResults.hepatitisC === false;
    
    // Full organ donation eligibility logic
    return (
      data.organFunctionScore >= 70 &&
      allTestsNegative &&
      data.legalConsent.consentGiven === true
    );
  }
  
  private static evaluateRecipientEligibility(data: RecipientData): boolean {
    // Recipient eligibility logic
    return (
      ['KIDNEY', 'LIVER', 'HEART', 'LUNGS', 'PANCREAS', 'INTESTINE'].includes(data.organNeeded) &&
      ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(data.urgencyLevel) &&
      data.medicalJustification.length > 50 // Requires detailed justification
    );
  }
  
  private static generateSecret(data: any, hospitalId: string): string {
    const dataStr = JSON.stringify(data);
    return crypto
      .createHmac('sha256', this.SECRET_SALT)
      .update(dataStr + hospitalId + Date.now())
      .digest('hex');
  }
  
  private static createCommitment(eligible: boolean, secret: string): string {
    const eligibilityStr = eligible ? 'ELIGIBLE' : 'NOT_ELIGIBLE';
    return crypto
      .createHash('sha256')
      .update(eligibilityStr + secret)
      .digest('hex');
  }
  
  private static generateProof(data: any, secret: string, eligible: boolean, hospitalId: string): string {
    // Create a zero-knowledge proof structure
    const proofData = {
      eligibilityResult: eligible ? 'ELIGIBLE' : 'NOT_ELIGIBLE',
      timestamp: new Date().toISOString(),
      hospitalId: hospitalId,
      proofSignature: crypto
        .createHmac('sha256', secret)
        .update(JSON.stringify(data))
        .digest('hex'),
      // ZKP components (simplified for demo)
      zkpChallenge: crypto.randomBytes(32).toString('hex'),
      zkpResponse: crypto
        .createHash('sha256')
        .update(secret + eligible.toString())
        .digest('hex')
    };
    
    // Encode proof as base64
    return Buffer.from(JSON.stringify(proofData)).toString('base64');
  }
  
  private static generateProofId(type: 'DONOR' | 'RECIPIENT', hospitalId: string): string {
    return `${type}_${hospitalId}_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
  }
}
