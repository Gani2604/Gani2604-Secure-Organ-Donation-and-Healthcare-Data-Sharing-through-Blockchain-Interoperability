import express, { Response } from 'express';
import { ZKPService } from '../services/zkpService';
import { emailService } from '../services/email';
import { User } from '../models/User';
import { logger } from '../utils/logger';
import { ZKProof } from '../models/ZKProof';
import { authenticateToken as authenticate, AuthRequest, requireRole } from '../middleware/auth';
import { ZKProofType, UserRole } from '../config/constants';

const router = express.Router();

const resolveNotificationEmail = (email?: string): string => {
  const raw = String(email || '').trim().toLowerCase();
  const devOverride = String(process.env.DEV_NOTIFICATION_EMAIL || '').trim().toLowerCase();

  const looksDeliverable = (addr: string) => {
    if (!addr) return false;
    // avoid bouncing on reserved/placeholder domains
    if (/@dev\.local$/i.test(addr)) return false;
    if (/@.*\.test$/i.test(addr)) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr);
  };

  if (looksDeliverable(raw)) return raw;
  if (looksDeliverable(devOverride)) return devOverride;
  return '';
};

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
router.post('/generate-eligibility-proof', async (req, res) => {
  try {
    const { age, bloodType, weight, height, medicalConditions, organType, requiredBloodType } = req.body;

    // Coerce numeric fields (frontend may send as strings)
    const ageNum = Number(age);
    const weightNum = Number(weight);
    const heightNum = Number(height);

    // Validate input
    if (!ageNum || !bloodType || !weightNum || !heightNum || !organType || !requiredBloodType) {
      res.status(400).json({
        error: 'Missing required fields',
        required: ['age', 'bloodType', 'weight', 'height', 'organType', 'requiredBloodType']
      });
      return;
    }

    // Validate age
    if (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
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
    if (Number.isNaN(weightNum) || weightNum < 20 || weightNum > 200) {
      res.status(400).json({ error: 'Weight must be between 20 and 200 kg' });
      return;
    }

    // Validate height
    if (Number.isNaN(heightNum) || heightNum < 100 || heightNum > 250) {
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
      age: ageNum,
      bloodType,
      weight: weightNum,
      height: heightNum,
      medicalConditions: medicalConditions || [],
      organType,
      requiredBloodType
    });

    logger.info(`✅ ZK proof generated - Eligible: ${result.eligible}`);

    // Save proof to MongoDB for doctor verification
    let savedProofId: string | undefined;
    try {
      const patientAddress = (req.headers['x-patient-address'] as string) || (req.body.patientAddress as string) || (req.body.walletAddress as string);
      let patientEmail = '';
      let patientName = '';
      if (patientAddress) {
        // Fetch patient info
        const patient = await User.findOne({ walletAddress: patientAddress.toLowerCase() });
        if (patient) {
          patientEmail = patient.email;
          patientName = patient.name;
        }
        const zkProof = await ZKProof.create({
          patientAddress: patientAddress.toLowerCase(),
          proofType: ZKProofType.ELIGIBILITY,
          organType: String(organType).toUpperCase(),
          eligible: Boolean(result.eligible),
          proofData: {
            proof: result.proof.proof,
            publicSignals: result.proof.publicSignals,
          },
          verified: false,
          metadata: {
            circuitId: 'organ-eligibility',
            proofSystem: 'groth16'
          },
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // Expires in 7 days
        });
        logger.info(`💾 ZK proof saved to database with ID: ${zkProof._id}`);
        savedProofId = String(zkProof._id);
        // Send email notification for ZKP request
        const notifyEmail = resolveNotificationEmail(patientEmail);
        if (notifyEmail) {
          await emailService.sendZKPRequestSubmittedEmail(
            notifyEmail,
            patientName || patientAddress,
            String(organType).toUpperCase()
          );
        } else {
          logger.warn(`⚠️ ZKP request email skipped: no deliverable email for ${patientAddress} (set DEV_NOTIFICATION_EMAIL or update user email)`);
        }
      } else {
        logger.warn('⚠️ ZKP proof saved/email skipped: missing x-patient-address header (or patientAddress in body)');
      }
    } catch (dbError) {
      logger.warn('⚠️ Failed to save proof to database:', dbError);
      // Continue even if DB save fails
    }

    res.json({
      success: true,
      ...result,
      proofId: savedProofId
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
router.post('/verify-eligibility-proof', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res) => {
  try {
    const { proofId, proof, publicInputs } = req.body;

    if (!proof || !publicInputs) {
      res.status(400).json({
        error: 'Missing proof or publicInputs'
      });
      return;
    }

    logger.info('🔍 Verifying ZK proof...');

    const isValid = await ZKPService.verifyEligibilityProof(proof, publicInputs);

    logger.info(`✅ ZK proof verification result: ${isValid}`);

    // Update DB record + send notification based on stored proof (preferred)
    if (proofId) {
      const existing = await ZKProof.findById(proofId);
      if (existing) {
        const signals = Array.isArray(publicInputs)
          ? publicInputs
          : (Array.isArray((existing as any)?.proofData?.publicSignals) ? (existing as any).proofData.publicSignals : []);

        const eligibleSignal = String((signals as any[])?.[2] ?? '0');
        const eligible = eligibleSignal === '1';

        existing.proofValid = Boolean(isValid);
        existing.eligible = Boolean(isValid) ? eligible : false;

        // Mark as reviewed so it leaves the pending queue (even if not eligible)
        existing.verified = true;
        existing.verifiedBy = req.user?.walletAddress;
        existing.verifiedAt = new Date();
        await existing.save();

        const patient = await User.findOne({ walletAddress: existing.patientAddress.toLowerCase() });
        const notifyEmail = resolveNotificationEmail(patient?.email);
        if (notifyEmail) {
          await emailService.sendZKPVerificationEmail(
            notifyEmail,
            patient?.name || existing.patientAddress,
            Boolean(isValid),
            Boolean(isValid) ? eligible : false,
            existing.organType || 'Unknown'
          );
        } else {
          logger.warn(`⚠️ ZKP verification email skipped: no deliverable email for ${existing.patientAddress} (set DEV_NOTIFICATION_EMAIL or update user email)`);
        }
      } else {
        logger.warn(`⚠️ verify-eligibility-proof: proofId not found: ${proofId}`);
      }
    } else {
      logger.warn('⚠️ verify-eligibility-proof: missing proofId; skipping DB update and email notification');
    }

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
 * GET /api/zkp/my-proofs
 * Return the authenticated patient's proofs (for patient dashboard history refresh)
 */
router.get('/my-proofs', authenticate, requireRole([UserRole.PATIENT]), async (req: AuthRequest, res: Response) => {
  try {
    const walletAddress = String(req.user?.walletAddress || '').toLowerCase();
    if (!walletAddress) {
      res.status(401).json({ success: false, message: 'Wallet address not found' });
      return;
    }

    const proofs = await (ZKProof as any)
      .find({ patientAddress: walletAddress })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const formatted = (proofs || []).map((p: any) => ({
      id: String(p._id),
      organType: p.organType || 'UNKNOWN',
      proofType: p.proofType,
      createdAt: p.createdAt,
      expiresAt: p.expiresAt,
      verified: Boolean(p.verifiedBy || p.verifiedAt || p.verified),
      verifiedAt: p.verifiedAt,
      verifiedBy: p.verifiedBy,
      proofValid: typeof p.proofValid === 'boolean' ? p.proofValid : undefined,
      eligible: typeof p.eligible === 'boolean' ? p.eligible : undefined
    }));

    res.json({
      success: true,
      data: {
        proofs: formatted,
        count: formatted.length
      }
    });
  } catch (error: any) {
    logger.error('❌ Error fetching patient ZK proofs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch proofs',
      error: error.message
    });
  }
});

/**
 * POST /api/zkp/check-eligibility
 * Get detailed eligibility report (for debugging/admin)
 * 
 * Body: Same as generate-eligibility-proof
 */
router.post('/check-eligibility', async (req, res) => {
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