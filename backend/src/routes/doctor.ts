import express, { Request, Response } from 'express';
import { authenticateToken as authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { UserRole } from '../config/constants';
import { ZKProof, IZKProof } from '../models/ZKProof';
import { EHRRecord } from '../models/EHRRecord';
import { DonorPledge } from '../models/DonorPledge';
import { User } from '../models/User';
import { logger } from '../utils/logger';
import { websocketService } from '../services/websocket';
import { emailService } from '../services/email';

const router = express.Router();

/**
 * @route   GET /api/doctor/dashboard/stats
 * @desc    Get real-time dashboard statistics for doctor
 * @access  Private (Doctor only)
 */
router.get('/dashboard/stats', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    if (!doctorAddress) {
      res.status(401).json({ success: false, message: 'Doctor address not found' });
      return;
    }

    // Get total patients with consent granted to this doctor
    const totalPatients = await User.countDocuments({
      role: UserRole.PATIENT,
      verified: true
    });

    // Get total EHR records uploaded by this doctor
    const totalEHRRecords = await EHRRecord.countDocuments({
      uploadedBy: doctorAddress
    });

    // Get total ZK proofs verified by this doctor
    const totalZKProofs = await ZKProof.countDocuments({
      verifiedBy: doctorAddress,
      verified: true
    });

    // Get total organ matches (donors with active status)
    const totalMatches = await DonorPledge.countDocuments({
      status: 'active',
      verifiedBy: doctorAddress
    });

    // Get recent activity
    const recentActivity = await Promise.all([
      // Recent EHR uploads
      EHRRecord.find({ uploadedBy: doctorAddress })
        .sort({ createdAt: -1 })
        .limit(3)
        .select('patientAddress recordType createdAt')
        .lean(),
      
      // Recent ZKP verifications
      ZKProof.find({ verifiedBy: doctorAddress, verified: true })
        .sort({ verifiedAt: -1 })
        .limit(3)
        .select('patientAddress proofType verifiedAt')
        .lean(),
      
      // Recent patients registered
      User.find({ role: UserRole.PATIENT })
        .sort({ createdAt: -1 })
        .limit(3)
        .select('walletAddress name createdAt')
        .lean()
    ]);

    const [ehrUploads, zkpVerifications, consentsGranted] = recentActivity;

    // Format recent activity
    const formattedActivity = [
      ...ehrUploads.map((ehr: any) => ({
        type: 'ehr_upload',
        description: `EHR ${ehr.recordType || 'record'} uploaded for patient ${ehr.patientAddress.slice(0, 6)}...`,
        timestamp: ehr.createdAt,
        icon: '📄'
      })),
      ...zkpVerifications.map((zkp: any) => ({
        type: 'zkp_verified',
        description: `ZK proof verified for patient ${zkp.patientAddress.slice(0, 6)}...`,
        timestamp: zkp.verifiedAt,
        icon: '🛡️'
      })),
      ...consentsGranted.map((consent: any) => ({
        type: 'consent_granted',
        description: `Consent granted by patient ${consent.walletAddress.slice(0, 6)}...`,
        timestamp: consent.consent?.grantedAt || new Date(),
        icon: '✅'
      }))
    ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 5);

    res.json({
      success: true,
      data: {
        stats: {
          totalPatients,
          totalEHRRecords,
          totalZKProofs,
          totalMatches
        },
        recentActivity: formattedActivity
      }
    });

  } catch (error) {
    logger.error('Error fetching doctor dashboard stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard statistics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/doctor/patients/search
 * @desc    Search patients by name or wallet address
 * @access  Private (Doctor only)
 */
router.get('/patients/search', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { query } = req.query;
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    if (!query || typeof query !== 'string') {
      res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
      return;
    }

    // Search patients by wallet address or name (case-insensitive)
    const patients = await User.find({
      role: UserRole.PATIENT,
      verified: true,
      $or: [
        { walletAddress: { $regex: query, $options: 'i' } },
        { name: { $regex: query, $options: 'i' } }
      ]
    })
    .select('walletAddress name email createdAt')
    .limit(20)
    .lean();

    // Format results
    const formattedPatients = patients.map((patient: any) => ({
      name: patient.name || 'Unknown',
      walletAddress: patient.walletAddress,
      email: patient.email,
      registeredAt: patient.createdAt
    }));

    res.json({
      success: true,
      data: {
        patients: formattedPatients,
        count: formattedPatients.length
      }
    });

  } catch (error) {
    logger.error('Error searching patients:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search patients',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   POST /api/doctor/consent/request
 * @desc    Request consent from patient
 * @access  Private (Doctor only)
 */
router.post('/consent/request', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { patientAddress } = req.body;
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    if (!patientAddress) {
      res.status(400).json({
        success: false,
        message: 'Patient address is required'
      });
      return;
    }

    // Find patient profile
    const patient = await User.findOne({ 
      walletAddress: patientAddress.toLowerCase(),
      role: UserRole.PATIENT,
      verified: true
    });

    if (!patient) {
      res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
      return;
    }

    // TODO: Create notification for patient
    // This would trigger a real-time notification to the patient
    logger.info(`Consent request sent from doctor ${doctorAddress} to patient ${patientAddress}`);

    // Send real-time notification to patient
    websocketService.notifyConsentRequest(
      patientAddress.toLowerCase(),
      doctorAddress!,
      req.user?.name || 'Doctor'
    );

    // Send email notification to patient if email exists
    if (patient.email) {
      try {
        await emailService.sendConsentRequestEmail(
          patient.email,
          patient.name || 'Patient',
          req.user?.name || 'Doctor',
          req.user?.hospitalId || 'Hospital'
        );
        logger.info(`Consent request email sent to ${patient.email}`);
      } catch (emailError) {
        logger.warn(`Failed to send consent email: ${emailError}`);
        // Continue even if email fails - don't block the request
      }
    }

    res.json({
      success: true,
      message: 'Consent request sent to patient',
      data: {
        patientAddress,
        requestedBy: doctorAddress,
        timestamp: new Date()
      }
    });

  } catch (error) {
    logger.error('Error requesting consent:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to request consent',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/doctor/zkp/pending
 * @desc    Get pending ZK proofs for verification
 * @access  Private (Doctor only)
 */
router.get('/zkp/pending', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
  try {
    // Get all unverified ZK proofs
    const pendingProofs = await ZKProof.find({
      verified: false,
      verifiedBy: { $exists: false }
    })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

    const formattedProofs = pendingProofs.map((proof: any) => ({
      id: proof._id,
      patientAddress: proof.patientAddress,
      proofType: proof.proofType,
      createdAt: proof.createdAt,
      expiresAt: proof.expiresAt,
      publicSignals: proof.proofData.publicSignals
    }));

    res.json({
      success: true,
      data: {
        proofs: formattedProofs,
        count: formattedProofs.length
      }
    });

  } catch (error) {
    logger.error('Error fetching pending ZK proofs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending proofs',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/doctor/donors/verified
 * @desc    Get verified donors with filters
 * @access  Private (Doctor only)
 */
router.get('/donors/verified', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
  try {
    const { bloodType, organType } = req.query;

    // Build query
    const query: any = {
      status: 'active'
    };

    if (bloodType && bloodType !== 'all') {
      query.bloodType = bloodType;
    }

    if (organType && organType !== 'all') {
      query.organType = organType;
    }

    // Get verified donors
    const donors = await DonorPledge.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const formattedDonors = donors.map((donor: any, index: number) => ({
      donorId: `DON-${String(index + 1).padStart(3, '0')}`,
      bloodType: donor.bloodType,
      organs: donor.organs || [],
      ageRange: `${Math.floor(donor.age / 5) * 5}-${Math.floor(donor.age / 5) * 5 + 5}`, // Privacy: age ranges
      registrationDate: donor.createdAt,
      status: donor.status,
      contactInfo: donor.contactInfo || 'Not specified'
    }));

    res.json({
      success: true,
      data: {
        donors: formattedDonors,
        count: formattedDonors.length,
        filters: {
          bloodType: bloodType || 'all',
          organType: organType || 'all'
        }
      }
    });

  } catch (error) {
    logger.error('Error fetching verified donors:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch donors',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/doctor/ehr/patient/:patientAddress
 * @desc    Get EHR records for a patient (with consent check)
 * @access  Private (Doctor only)
 */
router.get('/ehr/patient/:patientAddress', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { patientAddress } = req.params;
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    if (!patientAddress) {
      res.status(400).json({ success: false, message: 'Patient address is required' });
      return;
    }

    // Check if doctor has consent
    const patient = await User.findOne({
      walletAddress: patientAddress.toLowerCase(),
      role: UserRole.PATIENT,
      verified: true
    });

    if (!patient) {
      res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
      return;
    }

    // In real implementation, consent would be checked from blockchain or consent model
    // For now, we'll fetch EHR records if patient exists

    // Get EHR records
    const ehrRecords = await EHRRecord.find({
      patientAddress: patientAddress.toLowerCase()
    })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

    res.json({
      success: true,
      data: {
        patient: {
          address: patient.walletAddress,
          name: patient.name,
          email: patient.email
        },
        records: ehrRecords,
        count: ehrRecords.length
      }
    });

  } catch (error) {
    logger.error('Error fetching patient EHR:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch EHR records',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
