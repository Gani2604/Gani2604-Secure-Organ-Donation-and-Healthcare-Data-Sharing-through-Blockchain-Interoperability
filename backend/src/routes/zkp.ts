import express, { Response } from 'express';
import { ZKPService } from '../services/zkpService';
import { logger } from '../utils/logger';
import { ZKProof } from '../models/ZKProof';
import { authenticateToken as authenticate, AuthRequest } from '../middleware/auth';

const router = express.Router();

/**
 * POST /api/zkp/generate-eligibility-proof
 * Generate a zero-knowledge proof for organ transplant eligibility
 * 
 * Body:
 * - age: number (18-75)
 * - bloodType: string (O_NEG, O_POS, A_NEG, A_POS, B_NEG, B_POS, AB_NEG, AB_POS)
 * - weight: number (kg)
 * - height: number (cm)
 * - medicalConditions: string[]
 * - organType: string (HEART, LIVER, KIDNEY, LUNGS, PANCREAS, INTESTINE)
 * - requiredBloodType: string
 */
router.post('/generate-eligibility-proof', async (req, res): Promise<void> => {
  try {
    const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;

    // Validate input
    if (!age || !bloodType || !weight || !height || !organType || !requiredBloodType) {
      res.status(400).json({
        error: 'Missing required fields',
        required: ['age', 'bloodType', 'weight', 'height', 'organType', 'requiredBloodType']
      });
      return;
    }

    // Validate age
    if (age < 0 || age > 120) {
      res.status(400).json({ error: 'Invalid age' });
      return;
    }

    // Validate blood type
    const validBloodTypes = ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'];
    if (!validBloodTypes.includes(bloodType)) {
      res.status(400).json({
        error: 'Invalid blood type',
        validTypes: validBloodTypes
      });
      return;
    }

    // Validate weight
    if (weight < 20 || weight > 200) {
      res.status(400).json({ error: 'Weight must be between 20 and 200 kg' });
      return;
    }

    // Validate height
    if (height < 100 || height > 250) {
      res.status(400).json({ error: 'Height must be between 100 and 250 cm' });
      return;
    }

    // Validate organ type
    const validOrganTypes = ['HEART', 'LIVER', 'KIDNEY', 'LUNGS', 'LUNG', 'PANCREAS', 'INTESTINE'];
    if (!validOrganTypes.includes(organType.toUpperCase())) {
      res.status(400).json({
        error: 'Invalid organ type',
        validTypes: validOrganTypes
      });
      return;
    }

    logger.info(`📝 Generating ZK proof for ${organType} transplant eligibility...`);

    // Generate proof
    const result = await ZKPService.generateEligibilityProof({
      age,
      bloodType,
      weight,
      height,
      medicalConditions: medicalConditions || [],
      organType,
      requiredBloodType
    });

    logger.info(`✅ ZK proof generated - Eligible: ${result.eligible}`);

    // Save proof to MongoDB for doctor verification
    try {
      const patientAddress = req.headers['x-patient-address'] as string;
      
      if (patientAddress) {
        const zkProof = await ZKProof.create({
          patientAddress: patientAddress.toLowerCase(),
          proofType: 'ORGAN_ELIGIBILITY',
          proofData: {
            proof: result.proof,
            publicSignals: result.publicInputs,
          },
          verified: false,
          metadata: {
            circuitId: 'organ-eligibility',
            proofSystem: 'groth16'
          },
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Expires in 7 days
        });

        logger.info(`💾 ZK proof saved to database with ID: ${zkProof._id}`);
      }
    } catch (dbError) {
      logger.warn('⚠️ Failed to save proof to database:', dbError);
      // Continue even if DB save fails
    }

    res.json({
      success: true,
      ...result
    });
  } catch (error: any) {
    logger.error('❌ Error generating ZK proof:', error);
    res.status(500).json({
      error: 'Failed to generate proof',
      message: error.message
    });
  }
});

/**
 * POST /api/zkp/verify-eligibility-proof
 * Verify a zero-knowledge proof for organ transplant eligibility
 * 
 * Body:
 * - proof: ZKProof object
 * - publicInputs: object
 */
router.post('/verify-eligibility-proof', async (req, res): Promise<void> => {
  try {
    const { proof, publicInputs } = req.body;

    if (!proof || !publicInputs) {
      res.status(400).json({
        error: 'Missing proof or publicInputs'
      });
      return;
    }

    logger.info('🔍 Verifying ZK proof...');

    const isValid = await ZKPService.verifyEligibilityProof(proof, publicInputs);

    logger.info(`✅ ZK proof verification result: ${isValid}`);

    res.json({
      success: true,
      valid: isValid
    });
  } catch (error: any) {
    logger.error('❌ Error verifying ZK proof:', error);
    res.status(500).json({
      error: 'Failed to verify proof',
      message: error.message
    });
  }
});

/**
 * POST /api/zkp/check-eligibility
 * Get detailed eligibility report (for debugging/admin)
 * 
 * Body: Same as generate-eligibility-proof
 */
router.post('/check-eligibility', async (req, res): Promise<void> => {
  try {
    const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;

    if (!age || !bloodType || !weight || !height || !organType || !requiredBloodType) {
      res.status(400).json({
        error: 'Missing required fields'
      });
      return;
    }

    const report = ZKPService.getEligibilityReport({
      age,
      bloodType,
      weight,
      height,
      medicalConditions: medicalConditions || [],
      organType,
      requiredBloodType
    });

    res.json({
      success: true,
      ...report
    });
  } catch (error: any) {
    logger.error('❌ Error checking eligibility:', error);
    res.status(500).json({
      error: 'Failed to check eligibility',
      message: error.message
    });
  }
});

export default router;