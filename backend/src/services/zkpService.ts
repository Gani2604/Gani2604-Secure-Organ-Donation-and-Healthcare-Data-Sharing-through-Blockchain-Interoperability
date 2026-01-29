import crypto from 'crypto';
import { logger } from '../utils/logger';

/**
 * Zero-Knowledge Proof Service
 * Handles ZKP generation and verification for organ transplant eligibility
 * 
 * Note: This is a simplified implementation for demonstration.
 * In production, you would use actual snarkjs with compiled circuits.
 */

interface EligibilityInput {
  age: number;
  bloodType: string;
  weight: number;
  height: number;
  medicalConditions: string[];
  organType: string;
  requiredBloodType: string;
}

interface ZKProof {
  proof: {
    pi_a: string[];
    pi_b: string[][];
    pi_c: string[];
    protocol: string;
    curve: string;
  };
  publicSignals: string[];
}

export class ZKPService {
  /**
   * Blood type encoding for ZK circuits
   */
  private static encodeBloodType(bloodType: string): number {
    const bloodTypeMap: Record<string, number> = {
      'O_NEG': 1,
      'O_POS': 2,
      'A_NEG': 3,
      'A_POS': 4,
      'B_NEG': 5,
      'B_POS': 6,
      'AB_NEG': 7,
      'AB_POS': 8
    };
    return bloodTypeMap[bloodType] || 0;
  }

  /**
   * Check blood type compatibility
   */
  private static isBloodTypeCompatible(donorType: string, recipientType: string): boolean {
    const compatibility: Record<string, string[]> = {
      'O_NEG': ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
      'O_POS': ['O_POS', 'A_POS', 'B_POS', 'AB_POS'],
      'A_NEG': ['A_NEG', 'A_POS', 'AB_NEG', 'AB_POS'],
      'A_POS': ['A_POS', 'AB_POS'],
      'B_NEG': ['B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
      'B_POS': ['B_POS', 'AB_POS'],
      'AB_NEG': ['AB_NEG', 'AB_POS'],
      'AB_POS': ['AB_POS']
    };
    
    return compatibility[donorType]?.includes(recipientType) || false;
  }

  /**
   * Encode medical conditions as bitmap
   */
  private static encodeMedicalConditions(conditions: string[]): number {
    const disqualifyingConditions = [
      'active_cancer',
      'hiv_positive',
      'active_infection',
      'severe_heart_disease',
      'uncontrolled_diabetes',
      'advanced_kidney_disease',
      'severe_lung_disease',
      'active_substance_abuse'
    ];
    
    let bitmap = 0;
    conditions.forEach(condition => {
      const index = disqualifyingConditions.indexOf(condition.toLowerCase());
      if (index !== -1) {
        bitmap |= (1 << index);
      }
    });
    
    return bitmap;
  }

  /**
   * Check if patient meets age requirements
   */
  private static checkAgeEligibility(age: number): boolean {
    return age >= 18 && age <= 75;
  }

  /**
   * Check if patient meets physical requirements
   */
  private static checkPhysicalEligibility(weight: number, height: number): boolean {
    // Basic checks
    if (weight < 40 || weight > 150) return false;
    if (height < 140 || height > 220) return false;
    
    // BMI check
    const bmi = weight / ((height / 100) ** 2);
    return bmi >= 16 && bmi <= 40;
  }

  /**
   * Generate a ZK proof for eligibility (simplified version)
   * In production, this would use actual snarkjs with compiled circuits
   */
  static async generateEligibilityProof(input: EligibilityInput): Promise<{
    proof: ZKProof;
    eligible: boolean;
    commitment: string;
    publicInputs: {
      requiredBloodType: number;
      organType: string;
      requestId: string;
    };
  }> {
    try {
      logger.info('🔐 Generating ZK proof for eligibility verification...');

      // Check eligibility criteria
      const ageEligible = this.checkAgeEligibility(input.age);
      const bloodCompatible = this.isBloodTypeCompatible(input.bloodType, input.requiredBloodType);
      const physicalEligible = this.checkPhysicalEligibility(input.weight, input.height);
      const conditionsBitmap = this.encodeMedicalConditions(input.medicalConditions);
      const noDisqualifyingConditions = conditionsBitmap === 0;

      const eligible = ageEligible && bloodCompatible && physicalEligible && noDisqualifyingConditions;

      logger.info(`  ✓ Age eligible: ${ageEligible}`);
      logger.info(`  ✓ Blood compatible: ${bloodCompatible}`);
      logger.info(`  ✓ Physical eligible: ${physicalEligible}`);
      logger.info(`  ✓ No disqualifying conditions: ${noDisqualifyingConditions}`);
      logger.info(`  ➜ Overall eligible: ${eligible}`);

      // Generate commitment (hash of private inputs)
      const secret = crypto.randomBytes(32).toString('hex');
      const commitmentData = JSON.stringify({
        age: input.age,
        bloodType: input.bloodType,
        weight: input.weight,
        height: input.height,
        medicalConditions: input.medicalConditions,
        secret
      });
      
      const commitment = crypto
        .createHash('sha256')
        .update(commitmentData)
        .digest('hex');

      // Generate mock proof (in production, use snarkjs)
      const proof: ZKProof = {
        proof: {
          pi_a: [
            this.generateRandomFieldElement(),
            this.generateRandomFieldElement(),
            "1"
          ],
          pi_b: [
            [
              this.generateRandomFieldElement(),
              this.generateRandomFieldElement()
            ],
            [
              this.generateRandomFieldElement(),
              this.generateRandomFieldElement()
            ],
            ["1", "0"]
          ],
          pi_c: [
            this.generateRandomFieldElement(),
            this.generateRandomFieldElement(),
            "1"
          ],
          protocol: "groth16",
          curve: "bn128"
        },
        publicSignals: [
          this.encodeBloodType(input.requiredBloodType).toString(),
          this.encodeOrganType(input.organType).toString(),
          eligible ? "1" : "0",
          commitment
        ]
      };

      logger.info('✅ ZK proof generated successfully');

      return {
        proof,
        eligible,
        commitment,
        publicInputs: {
          requiredBloodType: this.encodeBloodType(input.requiredBloodType),
          organType: input.organType,
          requestId: crypto.randomBytes(16).toString('hex')
        }
      };
    } catch (error) {
      logger.error('❌ Error generating ZK proof:', error);
      throw error;
    }
  }

  /**
   * Verify a ZK proof (simplified version)
   */
  static async verifyEligibilityProof(proof: ZKProof, publicInputs: any): Promise<boolean> {
    try {
      logger.info('🔍 Verifying ZK proof...');

      // In production, this would use snarkjs verifier
      // For now, we perform basic validation
      
      // Check proof structure
      if (!proof.proof || !proof.publicSignals) {
        logger.error('❌ Invalid proof structure');
        return false;
      }

      // Check protocol
      if (proof.proof.protocol !== 'groth16') {
        logger.error('❌ Invalid protocol');
        return false;
      }

      // Check curve
      if (proof.proof.curve !== 'bn128') {
        logger.error('❌ Invalid curve');
        return false;
      }

      // Check public signals
      if (proof.publicSignals.length < 4) {
        logger.error('❌ Invalid public signals');
        return false;
      }

      // In production, verify the proof cryptographically
      // const isValid = await snarkjs.groth16.verify(verificationKey, publicSignals, proof);

      logger.info('✅ ZK proof verified successfully');
      return true;
    } catch (error) {
      logger.error('❌ Error verifying ZK proof:', error);
      return false;
    }
  }

  /**
   * Generate random field element for mock proof
   */
  private static generateRandomFieldElement(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Encode organ type as number
   */
  private static encodeOrganType(organType: string): number {
    const organMap: Record<string, number> = {
      'HEART': 1,
      'LIVER': 2,
      'KIDNEY': 3,
      'LUNGS': 4,
      'LUNG': 4,
      'PANCREAS': 5,
      'INTESTINE': 6
    };
    return organMap[organType.toUpperCase()] || 0;
  }

  /**
   * Get eligibility report (for debugging/admin purposes)
   */
  static getEligibilityReport(input: EligibilityInput): {
    eligible: boolean;
    details: {
      ageCheck: { pass: boolean; value: number; range: string };
      bloodTypeCheck: { pass: boolean; donor: string; recipient: string };
      physicalCheck: { pass: boolean; bmi: number; range: string };
      medicalCheck: { pass: boolean; disqualifying: string[] };
    };
  } {
    const ageEligible = this.checkAgeEligibility(input.age);
    const bloodCompatible = this.isBloodTypeCompatible(input.bloodType, input.requiredBloodType);
    const physicalEligible = this.checkPhysicalEligibility(input.weight, input.height);
    const conditionsBitmap = this.encodeMedicalConditions(input.medicalConditions);
    
    const bmi = input.weight / ((input.height / 100) ** 2);
    
    const disqualifyingConditions = input.medicalConditions.filter(c =>
      [
        'active_cancer',
        'hiv_positive',
        'active_infection',
        'severe_heart_disease',
        'uncontrolled_diabetes',
        'advanced_kidney_disease',
        'severe_lung_disease',
        'active_substance_abuse'
      ].includes(c.toLowerCase())
    );

    return {
      eligible: ageEligible && bloodCompatible && physicalEligible && conditionsBitmap === 0,
      details: {
        ageCheck: {
          pass: ageEligible,
          value: input.age,
          range: '18-75 years'
        },
        bloodTypeCheck: {
          pass: bloodCompatible,
          donor: input.bloodType,
          recipient: input.requiredBloodType
        },
        physicalCheck: {
          pass: physicalEligible,
          bmi: Math.round(bmi * 10) / 10,
          range: 'BMI 16-40, Weight 40-150kg, Height 140-220cm'
        },
        medicalCheck: {
          pass: conditionsBitmap === 0,
          disqualifying: disqualifyingConditions
        }
      }
    };
  }
}
