import { Router, Request, Response } from 'express';
import InterHospitalRequest from '../models/InterHospitalRequest';
import Hospital from '../models/Hospital';
import { authenticate } from '../middleware/auth';
import crypto from 'crypto';

const router = Router();

/**
 * POST /api/interhospital/request
 * Create a new inter-hospital request with ZKP
 */
router.post('/request', authenticate, async (req: Request, res: Response) => {
  try {
    const {
      requestorHospitalId,
      targetHospitalId,
      requestType,
      urgency,
      requestDetails,
      zkpProof
    } = req.body;

    const adminAddress = (req as any).user.walletAddress;

    // Verify requestor hospital exists
    const requestorHospital = await Hospital.findOne({ hospitalId: requestorHospitalId });
    if (!requestorHospital) {
      return res.status(404).json({
        success: false,
        message: 'Requestor hospital not found'
      });
    }

    // Verify target hospital exists
    const targetHospital = await Hospital.findOne({ hospitalId: targetHospitalId });
    if (!targetHospital) {
      return res.status(404).json({
        success: false,
        message: 'Target hospital not found'
      });
    }

    // Generate unique request ID
    const requestId = `REQ-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Create request
    const request = await InterHospitalRequest.create({
      requestId,
      requestorHospitalId,
      requestorHospitalName: requestorHospital.name,
      requestorAdminAddress: adminAddress,
      targetHospitalId,
      targetHospitalName: targetHospital.name,
      requestType,
      urgency: urgency || 'medium',
      requestDetails,
      zkpProof,
      status: 'pending',
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) // 48 hours
    });

    console.log(`✅ Inter-hospital request created: ${requestId}`);
    console.log(`   From: ${requestorHospital.name} → To: ${targetHospital.name}`);
    console.log(`   Type: ${requestType}, Urgency: ${urgency}`);

    return res.status(201).json({
      success: true,
      message: 'Request created successfully',
      data: request
    });

  } catch (error: any) {
    console.error('❌ Error creating inter-hospital request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create request',
      error: error.message
    });
  }
});

/**
 * GET /api/interhospital/incoming/:hospitalId
 * Get all incoming requests for a hospital
 */
router.get('/incoming/:hospitalId', authenticate, async (req: Request, res: Response) => {
  try {
    const { hospitalId } = req.params;
    const { status } = req.query;

    const query: any = {
      targetHospitalId: hospitalId,
      expiresAt: { $gt: new Date() }
    };

    if (status) {
      query.status = status;
    }

    const requests = await InterHospitalRequest.find(query)
      .sort({ urgency: -1, createdAt: -1 });

    return res.json({
      success: true,
      data: requests,
      count: requests.length
    });

  } catch (error: any) {
    console.error('❌ Error fetching incoming requests:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch requests',
      error: error.message
    });
  }
});

/**
 * GET /api/interhospital/outgoing/:hospitalId
 * Get all outgoing requests from a hospital
 */
router.get('/outgoing/:hospitalId', authenticate, async (req: Request, res: Response) => {
  try {
    const { hospitalId } = req.params;
    const { status } = req.query;

    const query: any = {
      requestorHospitalId: hospitalId
    };

    if (status) {
      query.status = status;
    }

    const requests = await InterHospitalRequest.find(query)
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: requests,
      count: requests.length
    });

  } catch (error: any) {
    console.error('❌ Error fetching outgoing requests:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch requests',
      error: error.message
    });
  }
});

/**
 * PUT /api/interhospital/respond/:requestId
 * Respond to an inter-hospital request (approve/reject)
 */
router.put('/respond/:requestId', authenticate, async (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;
    const { approved, sharedDataHash, remarks } = req.body;
    const adminAddress = (req as any).user.walletAddress;

    const request = await InterHospitalRequest.findOne({ requestId });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: `Request already ${request.status}`
      });
    }

    if ((request.expiresAt || new Date()) < new Date()) {
      request.status = 'expired';
      await request.save();
      return res.status(400).json({
        success: false,
        message: 'Request has expired'
      });
    }

    // Update request with response
    request.status = approved ? 'approved' : 'rejected';
    request.respondedBy = adminAddress;
    request.respondedAt = new Date();
    request.responseData = {
      approved,
      sharedDataHash: approved ? sharedDataHash : undefined,
      accessToken: approved ? crypto.randomBytes(32).toString('hex') : undefined,
      expiresAt: approved ? new Date(Date.now() + 24 * 60 * 60 * 1000) : undefined, // 24 hours
      remarks
    };

    await request.save();

    console.log(`✅ Request ${requestId} ${approved ? 'approved' : 'rejected'} by ${adminAddress}`);

    return res.json({
      success: true,
      message: `Request ${approved ? 'approved' : 'rejected'} successfully`,
      data: request
    });

  } catch (error: any) {
    console.error('❌ Error responding to request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to respond to request',
      error: error.message
    });
  }
});

/**
 * GET /api/interhospital/request/:requestId
 * Get details of a specific request
 */
router.get('/request/:requestId', authenticate, async (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;

    const request = await InterHospitalRequest.findOne({ requestId });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Request not found'
      });
    }

    return res.json({
      success: true,
      data: request
    });

  } catch (error: any) {
    console.error('❌ Error fetching request details:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch request details',
      error: error.message
    });
  }
});

/**
 * GET /api/interhospital/hospitals
 * Get list of all connected hospitals (for selection)
 */
router.get('/hospitals', authenticate, async (req: Request, res: Response) => {
  try {
    const hospitals = await Hospital.find({
      status: 'active',
      'dataSharing.enabled': true
    }).select('hospitalId name location.city location.state capabilities');

    console.log(`🏥 Returning ${hospitals.length} hospitals:`, hospitals.map(h => `${h.hospitalId}: ${h.name}`));

    // Disable caching
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    return res.json({
      success: true,
      data: hospitals
    });

  } catch (error: any) {
    console.error('❌ Error fetching hospitals:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch hospitals',
      error: error.message
    });
  }
});

export default router;
