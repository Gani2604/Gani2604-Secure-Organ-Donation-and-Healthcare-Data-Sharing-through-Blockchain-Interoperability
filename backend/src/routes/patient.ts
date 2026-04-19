import { Router, Request, Response } from 'express';
import { DonorPledge } from '../models/DonorPledge';
import { OrganRequest } from '../models/OrganRequest';
import { EHRUploadRecord } from '../models/EHRUploadRecord';
import { EHRConsent } from '../models/EHRConsent';

const router = Router();

/**
 * @route GET /api/patient/stats/:address
 * @desc Get patient dashboard statistics
 * @access Patient
 */
router.get('/stats/:address', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;
    const normalizedAddress = (address || "").toLowerCase();

    console.log(`[PATIENT API] Fetching stats for: ${normalizedAddress}`);

    // Count donor pledges made by this patient
    const totalDonorPledges = await DonorPledge.countDocuments({
      donorAddress: normalizedAddress
    });

    // Count active organ requests
    const activeOrganRequests = await OrganRequest.countDocuments({
      patientAddress: normalizedAddress,
      status: { $in: ['pending', 'matched'] }
    });

    // Count EHR records
    // NOTE: The active EHR implementation stores uploaded records in EHRUploadRecord
    const ehrRecords = await EHRUploadRecord.countDocuments({
      patientAddress: normalizedAddress
    });

    // Doctors with access is derived from active consent grants
    const now = new Date();
    const activeConsents = await EHRConsent.find({
      patientAddress: normalizedAddress,
      isActive: true,
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }]
    }).lean();

    const doctorsWithAccess = new Set(
      (activeConsents || []).map((c: any) => String(c?.doctorAddress || '').toLowerCase()).filter(Boolean)
    ).size;

    const stats = {
      totalDonorPledges,
      activeOrganRequests,
      ehrRecords,
      doctorsWithAccess
    };

    console.log(`[PATIENT API] Stats for ${normalizedAddress}:`, stats);

    return res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    console.error('❌ Error fetching patient stats:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch patient statistics',
      error: error.message
    });
  }
});

export default router;
