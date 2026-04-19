import express from 'express';
import { InterHospitalZKPController } from '../controllers/inter-hospital-zkp.controller';

const router = express.Router();

/**
 * ============================================
 * CORRECT ZKP BIDIRECTIONAL WORKFLOW
 * ============================================
 * 
 * Flow:
 * 1. Hospital A sends request → Hospital B
 * 2. Hospital B searches donors + generates ZKP
 * 3. Hospital B sends proof → Hospital A
 * 4. Hospital A verifies proof
 * 5. Hospital A approves → Limited data sharing
 * 
 * Bidirectional: Both hospitals can request from each other
 */

/**
 * STEP 1: Send Organ Request
 * Any hospital can send request to any other hospital
 * POST /api/inter-hospital/send-request
 */
router.post('/send-request', InterHospitalZKPController.sendRequest);

/**
 * STEP 2: Get Incoming Requests (for target hospital)
 * GET /api/inter-hospital/incoming-requests/:hospitalId
 */
router.get('/incoming-requests/:hospitalId', InterHospitalZKPController.getIncomingRequests);

/**
 * STEP 3: Process Request & Generate ZKP Proof
 * Target hospital searches donors and generates ZKP
 * POST /api/inter-hospital/process-request/:requestId
 */
router.post('/process-request/:requestId', InterHospitalZKPController.processRequestAndGenerateProof);

/**
 * STEP 3B: Attach EHR Files (for EHR requests only)
 * Hospital uploads patient EHR records for sharing
 * POST /api/inter-hospital/attach-ehr-files/:requestId
 */
router.post('/attach-ehr-files/:requestId', InterHospitalZKPController.attachEHRFiles);

/**
 * STEP 4: Get Outgoing Requests (for requesting hospital)
 * GET /api/inter-hospital/outgoing-requests/:hospitalId
 */
router.get('/outgoing-requests/:hospitalId', InterHospitalZKPController.getOutgoingRequests);

/**
 * STEP 5: Verify ZKP Proof
 * Requesting hospital verifies proof from target hospital
 * POST /api/inter-hospital/verify-proof/:requestId
 */
router.post('/verify-proof/:requestId', InterHospitalZKPController.verifyZKPProof);

/**
 * STEP 6: Approve Match
 * After verification, approve and request data sharing
 * POST /api/inter-hospital/approve-match/:requestId
 */
router.post('/approve-match/:requestId', InterHospitalZKPController.approveMatch);

/**
 * STEP 7: Get Shared Data (after approval)
 * GET /api/inter-hospital/shared-data/:requestId
 */
router.get('/shared-data/:requestId', InterHospitalZKPController.getSharedData);

/**
 * Download a shared EHR file (after approval)
 * GET /api/inter-hospital/ehr-file/:requestId/:fileIndex
 */
router.get('/ehr-file/:requestId/:fileIndex', InterHospitalZKPController.getSharedEHRFile);

/**
 * Get all hospitals (for dropdown selection)
 * GET /api/inter-hospital/hospitals
 */
router.get('/hospitals', async (req, res) => {
  try {
    const Hospital = require('../models/Hospital').default;
    const hospitals = await Hospital.find({ status: 'active' })
      .select('hospitalId name location.city location.state')
      .lean();
    
    res.json({
      success: true,
      hospitals
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch hospitals',
      error: error.message
    });
  }
});

export default router;
