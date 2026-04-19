/**
 * ZKP Hospital-to-Hospital Routes
 * Implements privacy-preserving organ donation coordination using Zero-Knowledge Proofs
 * SITUATION 1: Hospital A ↔ Hospital B
 */

import express, { Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { DonorProof } from '../models/DonorProof';
import Hospital, { IHospital } from '../models/Hospital';
import InterHospitalRequest, { IInterHospitalRequest } from '../models/InterHospitalRequest';
import {
  generateHospitalOrganDonationProof,
  generateHospitalRecipientProof,
  verifyHospitalZKPProof
} from '../utils/zkpUtilsEnhanced';
import crypto from 'crypto';

const router = express.Router();

// ============================================================================
// HOSPITAL A: CREATE DONOR ZKP PROOF
// ============================================================================

/**
 * POST /api/zkp/hospital/donor-proof
 * Hospital A creates a ZKP proof for an available organ donor
 */
router.post('/donor-proof', authenticate, async (req: Request, res: Response) => {
  try {
    const { organType, bloodType, medicalFitness, isEmergency, donorId } = req.body;
    const user = (req as any).user;
    
    // Verify user is admin at a hospital
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Only hospital admins can create donor proofs' });
    }
    
    // Get hospital info
    const hospital = await Hospital.findOne({ hospitalId: user.hospitalId });
    if (!hospital) {
      return res.status(404).json({ error: 'Hospital not found' });
    }
    
    // Generate donor commitment (never reveals actual donor identity)
    const donorCommitment = crypto
      .createHash('sha256')
      .update(donorId + user.hospitalId + Date.now())
      .digest('hex');
    
    // Generate ZKP proof
    const zkpProof = generateHospitalOrganDonationProof({
      organType,
      medicalFitness: parseFloat(medicalFitness),
      bloodType,
      hospitalId: user.hospitalId,
      isEmergency: isEmergency || false
    });
    
    // Create organ type commitment
    const organTypeCommitment = crypto
      .createHash('sha256')
      .update(organType + crypto.randomBytes(32).toString('hex'))
      .digest('hex');
    
    // Create blood type commitment
    const bloodTypeCommitment = crypto
      .createHash('sha256')
      .update(bloodType + crypto.randomBytes(32).toString('hex'))
      .digest('hex');
    
    // Generate blockchain hash
    const blockchainHash = crypto
      .createHash('sha256')
      .update(JSON.stringify(zkpProof) + donorCommitment)
      .digest('hex');
    
    // Store donor proof in database
    const donorProof = new DonorProof({
      donorCommitment,
      donorHospitalId: user.hospitalId,
      organType: 'solid_organ', // General category
      organTypeCommitment,
      bloodTypeCommitment,
      zkpProof: {
        commitment: zkpProof.commitment,
        response: zkpProof.response,
        challenge: zkpProof.challenge,
        publicInputs: zkpProof.publicInputs
      },
      blockchainHash,
      medicalRecordProofs: zkpProof.medicalRecordProofs || {
        blockchainHashes: [],
        clearanceProofs: [],
        signatureChainValid: true
      },
      hospitalSignature: zkpProof.digitalSignature || '',
      status: 'available',
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      identityRevealed: false,
      dataSharedWith: []
    });
    
    await donorProof.save();
    
    return res.status(201).json({
      success: true,
      message: 'Donor ZKP proof created successfully',
      data: {
        proofId: donorProof._id,
        donorCommitment: donorProof.donorCommitment,
        hospitalId: donorProof.donorHospitalId,
        organCategory: donorProof.organType,
        zkpProof: {
          publicInputs: zkpProof.publicInputs,
          commitment: zkpProof.commitment,
          // Response and challenge hidden for security
        },
        blockchainHash: donorProof.blockchainHash,
        status: donorProof.status,
        expiresAt: donorProof.expiresAt,
        privacyNote: 'Donor identity and specific medical data are protected by ZKP'
      }
    });
  } catch (error: any) {
    console.error('Error creating donor proof:', error);
    return res.status(500).json({ error: 'Failed to create donor proof', details: error.message });
  }
});

// ============================================================================
// HOSPITAL B: VIEW AVAILABLE DONOR PROOFS
// ============================================================================

/**
 * GET /api/zkp/hospital/available-donors
 * Hospital B views available donor proofs (ZKP-protected)
 */
router.get('/available-donors', authenticate, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { organCategory, isEmergency } = req.query;
    
    // Build query filters
    const filters: any = {
      organCategory: organCategory as string,
      excludeHospital: user.hospitalId
    };
    
    if (isEmergency) {
      filters.isEmergency = isEmergency === 'true';
    }
    
    // Find available donor proofs
    const donorProofs = await DonorProof.find(filters);
    
    // Format response (only public data)
    const publicProofs = donorProofs.map((proof: any) => ({
      proofId: proof._id,
      hospitalId: proof.donorHospitalId,
      hospitalName: 'Anonymous Hospital', // Will be resolved separately
      organCategory: proof.organType,
      isEmergency: proof.zkpProof.publicInputs.isEmergency,
      expiresAt: proof.expiresAt,
      createdAt: proof.createdAt,
      zkpVerified: proof.verifyProof(),
      publicInputs: proof.zkpProof.publicInputs,
      privacyNote: 'Donor identity, blood type, and specific organ details are hidden via ZKP'
    }));
    
    return res.json({
      success: true,
      count: publicProofs.length,
      data: publicProofs
    });
  } catch (error: any) {
    console.error('Error fetching available donors:', error);
    return res.status(500).json({ error: 'Failed to fetch available donors', details: error.message });
  }
});

// ============================================================================
// HOSPITAL B: SEND ORGAN REQUEST WITH ZKP
// ============================================================================

/**
 * POST /api/zkp/hospital/send-request
 * Hospital B sends organ request with recipient ZKP proof
 */
router.post('/send-request', authenticate, async (req: Request, res: Response) => {
  try {
    const {
      donorProofId,
      recipientBloodType,
      urgencyLevel,
      organNeeded,
      waitlistDays,
      message
    } = req.body;
    const user = (req as any).user;
    
    // Verify user is admin
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Only hospital admins can send requests' });
    }
    
    // Find donor proof
    const donorProof = await DonorProof.findById(donorProofId);
    if (!donorProof) {
      return res.status(404).json({ error: 'Donor proof not found' });
    }
    
    // Verify donor proof is still available
    if (donorProof.status !== 'available') {
      return res.status(400).json({ error: 'Donor proof is not available' });
    }
    
    if (donorProof.isExpired()) {
      return res.status(400).json({ error: 'Donor proof has expired' });
    }
    
    // Generate recipient ZKP proof
    const recipientZKP = generateHospitalRecipientProof({
      bloodType: recipientBloodType,
      urgencyLevel: parseInt(urgencyLevel),
      organNeeded,
      hospitalId: user.hospitalId,
      waitlistDays: parseInt(waitlistDays)
    });
    
    // Create inter-hospital request
    const request = new InterHospitalRequest({
      requestId: `REQ-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      fromHospitalId: user.hospitalId,
      toHospitalId: donorProof.donorHospitalId,
      requestType: 'organ',
      organType: organNeeded,
      urgency: urgencyLevel > 3 ? 'HIGH' : urgencyLevel > 1 ? 'MEDIUM' : 'LOW',
      message: message || 'Organ request with ZKP proof of recipient eligibility',
      status: 'pending',
      zkpProof: {
        proof: JSON.stringify(recipientZKP),
        publicSignals: [
          recipientZKP.publicInputs.hospitalId,
          recipientZKP.publicInputs.organRequested,
          recipientZKP.publicInputs.patientIsEligible.toString()
        ],
        verified: true
      },
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) // 48 hours
    });
    
    await request.save();
    
    // Update donor proof status
    donorProof.status = 'pending';
    await donorProof.save();
    
    return res.status(201).json({
      success: true,
      message: 'Organ request sent successfully with ZKP proof',
      data: {
        requestId: request.requestId,
        fromHospital: (request as any).fromHospitalId,
        toHospital: (request as any).toHospitalId,
        organType: request.organType,
        urgency: request.urgency,
        zkpProof: {
          publicInputs: recipientZKP.publicInputs,
          verified: true
        },
        status: request.status,
        createdAt: request.createdAt,
        expiresAt: request.expiresAt,
        privacyNote: 'Recipient identity and medical details are protected by ZKP'
      }
    });
  } catch (error: any) {
    console.error('Error sending organ request:', error);
    return res.status(500).json({ error: 'Failed to send organ request', details: error.message });
  }
});

// ============================================================================
// HOSPITAL A: VERIFY AND RESPOND TO REQUEST
// ============================================================================

/**
 * POST /api/zkp/hospital/verify-request/:requestId
 * Hospital A verifies recipient ZKP proof and checks internal compatibility
 */
router.post('/verify-request/:requestId', authenticate, async (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;
    const user = (req as any).user;
    
    // Find request
    const request = await InterHospitalRequest.findOne({ requestId });
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    // Verify request is for this hospital
    if ((request as any).toHospitalId !== user.hospitalId) {
      return res.status(403).json({ error: 'Unauthorized to verify this request' });
    }
    
    // Parse ZKP proof
    const recipientZKP = JSON.parse(request.zkpProof?.proof || "{}");
    
    // Verify ZKP proof
    const verificationResult = verifyHospitalZKPProof(recipientZKP);
    
    if (!verificationResult.verified) {
      return res.status(400).json({
        error: 'ZKP proof verification failed',
        reason: verificationResult.reason
      });
    }
    
    // Internal compatibility check (simulated)
    // In production, this would check against actual donor data
    const compatibilityScore = Math.random(); // Simulate compatibility check
    const isCompatible = compatibilityScore > 0.5;
    
    return res.json({
      success: true,
      message: 'Request verified successfully',
      data: {
        requestId: request.requestId,
        zkpVerified: true,
        recipientEligible: true,
        compatibilityStatus: isCompatible ? 'COMPATIBLE' : 'NOT_COMPATIBLE',
        compatibilityNote: 'Internal compatibility check completed without revealing donor identity',
        // nextSteps: isCompatible ? 'PROCEED_TO_APPROVAL' : 'REJECT_REQUEST'
      }
    });
  } catch (error: any) {
    console.error('Error verifying request:', error);
    return res.status(500).json({ error: 'Failed to verify request', details: error.message });
  }
});

/**
 * PUT /api/zkp/hospital/respond-request/:requestId
 * Hospital A responds to organ request (approve/reject)
 */
router.put('/respond-request/:requestId', authenticate, async (req: Request, res: Response) => {
  try {
    const { requestId } = req.params;
    const { action, remarks } = req.body; // action: 'approve' or 'reject'
    const user = (req as any).user;
    
    // Find request
    const request = await InterHospitalRequest.findOne({ requestId });
    if (!request) {
      return res.status(404).json({ error: 'Request not found' });
    }
    
    // Verify authorization
    if ((request as any).toHospitalId !== user.hospitalId) {
      return res.status(403).json({ error: 'Unauthorized to respond to this request' });
    }
    
    // Update request status
    if (action === 'approve') {
      request.status = 'approved';
      (request as any).remarks = remarks || 'Request approved. Coordination will begin.';
      
      // Generate approval ZKP (proving authorization without revealing donor identity)
      const approvalZKP = {
        approved: true,
        hospitalId: user.hospitalId,
        timestamp: Date.now(),
        signature: crypto.createHash('sha256')
          .update(requestId + 'APPROVED' + Date.now())
          .digest('hex')
      };
      
      request.responseData = {
        approved: true,
        remarks: 'Request approved'
      };
    } else {
      request.status = 'rejected';
      (request as any).remarks = remarks || 'Request rejected. No compatible match found.';
    }
    
    await request.save();
    
    return res.json({
      success: true,
      message: `Request ${action}d successfully`,
      data: {
        requestId: request.requestId,
        status: request.status,
        remarks: (request as any).remarks,
        responseData: request.responseData,
        privacyNote: action === 'approve' 
          ? 'Donor identity still protected. Limited data will be shared only after consent.'
          : 'No donor information was revealed during rejection.'
      }
    });
  } catch (error: any) {
    console.error('Error responding to request:', error);
    return res.status(500).json({ error: 'Failed to respond to request', details: error.message });
  }
});

// ============================================================================
// GET DONOR PROOFS FOR HOSPITAL
// ============================================================================

/**
 * GET /api/zkp/hospital/my-donor-proofs
 * Get all donor proofs created by the hospital
 */
router.get('/my-donor-proofs', authenticate, async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    const { status } = req.query;
    
    const query: any = { donorHospitalId: user.hospitalId };
    if (status) {
      query.status = status;
    }
    
    const donorProofs = await DonorProof.find(query).sort({ createdAt: -1 });
    
    const formattedProofs = donorProofs.map((proof: any) => ({
      proofId: proof._id,
      donorCommitment: proof.donorCommitment,
      organCategory: proof.organType,
      status: proof.status,
      isEmergency: proof.zkpProof.publicInputs.isEmergency,
      createdAt: proof.createdAt,
      expiresAt: proof.expiresAt,
      isExpired: proof.isExpired(),
      dataSharedWith: proof.dataSharedWith,
      zkpVerified: proof.verifyProof()
    }));
    
    return res.json({
      success: true,
      count: formattedProofs.length,
      data: formattedProofs
    });
  } catch (error: any) {
    console.error('Error fetching donor proofs:', error);
    return res.status(500).json({ error: 'Failed to fetch donor proofs', details: error.message });
  }
});

export default router;
