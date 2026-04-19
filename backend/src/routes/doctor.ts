import express, { Request, Response } from 'express';
import { authenticateToken as authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { UserRole, DonorStatus, BLOOD_TYPE_NAMES, RequestStatus as OrganRequestStatus } from '../config/constants';
import { ZKProof, IZKProof } from '../models/ZKProof';
import { EHRUploadRecord } from '../models/EHRUploadRecord';
import { DonorPledge } from '../models/DonorPledge';
import { OrganRequest } from '../models/OrganRequest';
import { User } from '../models/User';
import { EHRConsent } from '../models/EHRConsent';
import { logger } from '../utils/logger';
import { websocketService } from '../services/websocket';
import { emailService } from '../services/email';

const router = express.Router();

/**
 * @route   GET /api/doctor/dashboard/stats
 * @desc    Get real-time dashboard statistics for doctor
 * @access  Private (Doctor only)
 */
router.get('/dashboard/stats', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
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
    const totalEHRRecords = await EHRUploadRecord.countDocuments({
      doctorAddress: doctorAddress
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
      EHRUploadRecord.find({ doctorAddress: doctorAddress })
        .sort({ uploadedAt: -1 })
        .limit(3)
        .select('patientAddress recordType uploadedAt')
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
        timestamp: ehr.uploadedAt,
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

    return res.json({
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
    return res.status(500).json({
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
router.get('/patients/search', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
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

    return res.json({
      success: true,
      data: {
        patients: formattedPatients,
        count: formattedPatients.length
      }
    });

  } catch (error) {
    logger.error('Error searching patients:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to search patients',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/doctor/patients/suggested
 * @desc    Return suggested patients for doctor UI (recent organ requests + demo patients)
 * @access  Private (Doctor only)
 */
router.get('/patients/suggested', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    if (!doctorAddress) {
      return res.status(401).json({
        success: false,
        message: 'Doctor address not found'
      });
    }

    const organRequests = await OrganRequest.find({
      status: { $in: [OrganRequestStatus.PENDING, OrganRequestStatus.MATCHED] }
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('patientAddress patientName age bloodType status updatedAt createdAt')
      .lean();

    // Deduplicate by patientAddress (a patient may have multiple organ requests)
    const organPatientMap = new Map<string, any>();
    for (const r of organRequests) {
      const walletAddress = String((r as any).patientAddress || '').toLowerCase();
      if (!walletAddress) continue;
      if (organPatientMap.has(walletAddress)) continue;
      organPatientMap.set(walletAddress, {
        walletAddress,
        name: (r as any).patientName || 'Patient',
        bloodType: (BLOOD_TYPE_NAMES as Record<number, string>)[Number((r as any).bloodType)] || 'N/A',
        consentStatus: 'not_granted',
        lastUpdated: ((r as any).updatedAt || (r as any).createdAt || new Date()).toISOString(),
        source: 'organ_request',
        organRequestStatus: (r as any).status,
        age: (r as any).age
      });
    }

    const candidates = Array.from(organPatientMap.values());

    // Filter out patients that already granted consent to this doctor
    const now = Date.now();
    const hasActiveConsent = async (patientAddress: string) => {
      const consent = await EHRConsent.findOne({
        patientAddress,
        doctorAddress,
        isActive: true
      })
        .select('expiresAt')
        .lean();

      if (!consent) return false;
      if (!consent.expiresAt) return true;
      const expires = new Date(consent.expiresAt).getTime();
      if (Number.isNaN(expires)) return true;
      return expires > now;
    };

    const patientsWithConsentFlags = await Promise.all(
      candidates.map(async (p) => ({
        patient: p,
        hasConsent: await hasActiveConsent(p.walletAddress)
      }))
    );

    const patients = patientsWithConsentFlags
      .filter(x => !x.hasConsent)
      .map(x => x.patient)
      .slice(0, 12);

    return res.json({
      success: true,
      data: {
        patients,
        count: patients.length
      }
    });
  } catch (error) {
    logger.error('Error fetching suggested patients:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch suggested patients',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   POST /api/doctor/consent/request
 * @desc    Request consent from patient
 * @access  Private (Doctor only)
 */
router.post('/consent/request', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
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

    const normalizedPatient = patientAddress.toLowerCase();

    // Find patient profile (optional in demo flows)
    const patient = await User.findOne({
      walletAddress: normalizedPatient,
      role: UserRole.PATIENT,
      verified: true
    });

    // TODO: Create notification for patient
    // This would trigger a real-time notification to the patient
    logger.info(`Consent request sent from doctor ${doctorAddress} to patient ${normalizedPatient}`);

    // Send real-time notification to patient (only if patient exists in DB)
    if (patient) {
      websocketService.notifyConsentRequest(
        normalizedPatient,
        doctorAddress!,
        req.user?.name || 'Doctor'
      );
    }

    // Send email notification to patient if email exists
    if (patient?.email) {
      try {
        const sent = await emailService.sendConsentRequestEmail(
          patient.email,
          patient.name || 'Patient',
          req.user?.name || 'Doctor',
          req.user?.hospitalId || 'Hospital'
        );
        if (sent) {
          logger.info(`Consent request email sent to ${patient.email}`);
        } else {
          logger.warn(`Consent request email skipped for ${patient.email}`);
        }
      } catch (emailError) {
        logger.warn(`Failed to send consent email: ${emailError}`);
        // Continue even if email fails - don't block the request
      }
    }

    return res.json({
      success: true,
      message: 'Consent request sent to patient',
      data: {
        patientAddress: normalizedPatient,
        requestedBy: doctorAddress,
        timestamp: new Date(),
        notifiedPatient: Boolean(patient)
      }
    });

  } catch (error) {
    logger.error('Error requesting consent:', error);
    return res.status(500).json({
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
      organType: proof.organType || 'UNKNOWN',
      proofType: proof.proofType,
      createdAt: proof.createdAt,
      expiresAt: proof.expiresAt,
      publicSignals: proof.proofData.publicSignals,
      proofData: {
        proof: proof.proofData.proof,
        publicSignals: proof.proofData.publicSignals
      }
    }));

    return res.json({
      success: true,
      data: {
        proofs: formattedProofs,
        count: formattedProofs.length
      }
    });

  } catch (error) {
    logger.error('Error fetching pending ZK proofs:', error);
    return res.status(500).json({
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

    return res.json({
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
    return res.status(500).json({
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
router.get('/ehr/patient/:patientAddress', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response) => {
  try {
    const { patientAddress } = req.params;
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    if (!patientAddress) {
      res.status(400).json({ success: false, message: 'Patient address is required' });
      return;
    }

    const normalizedPatient = patientAddress.toLowerCase();

    const patient = await User.findOne({
      walletAddress: normalizedPatient,
      role: UserRole.PATIENT,
      verified: true
    });

    // Consent is persistent (Mongo). If consent is not granted, still allow doctor
    // to view records THEY uploaded for that patient (so uploads always appear in View EHR).
    const consent = await EHRConsent.findOne({
      patientAddress: normalizedPatient,
      doctorAddress: doctorAddress,
      isActive: true
    }).lean();

    const isExpired = (expiresAt?: string | null) => {
      if (!expiresAt) return false;
      const expires = new Date(expiresAt).getTime();
      if (Number.isNaN(expires)) return false;
      return expires <= Date.now();
    };

    const hasConsent = Boolean(consent) && !isExpired(consent?.expiresAt);

    const recordQuery: any = { patientAddress: normalizedPatient };
    if (!hasConsent) {
      recordQuery.doctorAddress = doctorAddress;
    }

    const ehrRecords = await EHRUploadRecord.find(recordQuery)
      .sort({ uploadedAt: -1 })
      .limit(50)
      .lean();

    const sanitized = (ehrRecords || []).map((r: any) => {
      const {
        _id,
        encryptedFile,
        encryptionKey,
        encryptionIv,
        encryptionTag,
        ...rest
      } = r;

      return {
        id: String(_id),
        ...rest
      };
    });

    return res.json({
      success: true,
      data: {
        patient: {
          address: patient?.walletAddress || normalizedPatient,
          name: patient?.name || 'Patient',
          email: patient?.email || ''
        },
        records: sanitized,
        count: sanitized.length,
        access: hasConsent ? 'full' : 'limited'
      }
    });

  } catch (error) {
    logger.error('Error fetching patient EHR:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch EHR records',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route GET /api/doctor/donors
 * @desc Get list of verified donors for doctor view
 * @access Doctor
 */
router.get('/donors', authenticate, requireRole([UserRole.DOCTOR]), async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10, bloodType, organType } = req.query;

    console.log(`[DOCTOR API] 🔍 Fetching donors list - Filters: bloodType=${bloodType}, organType=${organType}`);

    const query: any = { status: DonorStatus.VERIFIED };

    if (bloodType && bloodType !== 'all') {
      query.bloodType = parseInt(bloodType as string);
      console.log(`[DOCTOR API] 🩸 Blood type filter: ${query.bloodType}`);
    }

    if (organType && organType !== 'all') {
      query.organs = parseInt(organType as string);
      console.log(`[DOCTOR API] 🫀 Organ type filter: ${query.organs}`);
    }

    console.log(`[DOCTOR API] 🔍 Query:`, JSON.stringify(query));

    const donors = await DonorPledge.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean();

    const total = await DonorPledge.countDocuments(query);

    console.log(`[DOCTOR API] ✅ Found ${donors.length} donors (total: ${total})`);
    if (donors.length > 0) {
      console.log(`[DOCTOR API] 👀 First donor sample:`, {
        id: donors[0]?._id,
        status: donors[0]?.status,
        bloodType: donors[0]?.bloodType,
        organs: donors[0]?.organs || []
      });
    }

    // Helper functions for conversion
    const bloodTypeToString = (bt: number): string => {
      const types = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      return types[bt] || 'Unknown';
    };

    const organTypeToString = (ot: number): string => {
      const organs = ['Heart', 'Liver', 'Kidney', 'Lungs', 'Pancreas'];
      return organs[ot] || 'Unknown';
    };

    const getAgeRange = (age: number): string => {
      if (age < 18) return '<18';
      if (age < 30) return '18-29';
      if (age < 50) return '30-49';
      if (age < 65) return '50-64';
      return '65+';
    };

    // Transform data to match frontend interface
    const transformedDonors = donors.map((donor: any) => ({
      donorId: donor._id.toString(),
      bloodType: bloodTypeToString(donor.bloodType),
      organs: Array.isArray(donor.organs) ? donor.organs.map(organTypeToString) : [],
      ageRange: getAgeRange(donor.age),
      registrationDate: donor.createdAt,
      status: donor.status === 'verified' ? 'active' : donor.status
    }));

    console.log(`[DOCTOR API] 📦 Returning ${transformedDonors.length} transformed donors`);

    return res.json({
      success: true,
      data: transformedDonors,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching donors:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch donors',
      error: error.message
    });
  }
});

/**
 * @route GET /api/doctor/allocation-history
 * @desc Get allocation history for doctor
 * @access Doctor
 */
router.get('/allocation-history', authenticate, requireRole([UserRole.DOCTOR]), async (req: Request, res: Response) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const doctorAddress = (req as any).user?.walletAddress;

    if (!doctorAddress) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Doctor address not found'
      });
    }

    console.log(`[DOCTOR API] Fetching allocation history for: ${doctorAddress}`);

    const { OrganAllocation } = await import('../models/OrganAllocation');

    const allocations = await OrganAllocation.find({
      suggestedBy: doctorAddress.toLowerCase()
    })
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean();

    const total = await OrganAllocation.countDocuments({
      suggestedBy: doctorAddress.toLowerCase()
    });

    console.log(`[DOCTOR API] Found ${allocations.length} allocations (total: ${total})`);

    // Helper functions for conversion
    const bloodTypeToString = (bt: number): string => {
      const types = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
      return types[bt] || 'Unknown';
    };

    const organTypeToString = (ot: number): string => {
      const organs = ['Heart', 'Liver', 'Kidney', 'Lungs', 'Pancreas'];
      return organs[ot] || 'Unknown';
    };

    const getStatusString = (status: string): 'Completed' | 'In Progress' | 'Cancelled' => {
      if (status === 'completed') return 'Completed';
      if (status === 'cancelled') return 'Cancelled';
      return 'In Progress';
    };

    // Transform data to match frontend interface
    const transformedAllocations = allocations.map((alloc: any) => ({
      id: alloc._id.toString(),
      patientId: alloc.patientId || 'Unknown',
      patientName: alloc.patientName || 'Unknown Patient',
      donorId: alloc.donorPledgeId || 'Unknown',
      donorName: alloc.donorName || 'Unknown Donor',
      organType: organTypeToString(alloc.organType),
      bloodType: bloodTypeToString(alloc.bloodType),
      allocationDate: alloc.createdAt,
      status: getStatusString(alloc.status || 'pending'),
      admin: alloc.approvedBy || 'Pending',
      txHash: alloc.txHash || '',
      details: {
        surgeryDate: alloc.surgeryDate,
        hospital: alloc.hospital || 'Not specified',
        notes: alloc.notes || '',
        complications: alloc.complications || ''
      }
    }));

    return res.json({
      success: true,
      data: transformedAllocations,
      pagination: {
        currentPage: Number(page),
        totalPages: Math.ceil(total / Number(limit)),
        totalItems: total,
        itemsPerPage: Number(limit)
      }
    });
  } catch (error: any) {
    console.error('❌ Error fetching allocation history:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch allocation history',
      error: error.message
    });
  }
});

export default router;
