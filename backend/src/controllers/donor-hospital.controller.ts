import { Request, Response } from 'express';
import DonorRecord from '../models/DonorRecord';
import RecipientRecord from '../models/RecipientRecord';
import InterHospitalRequest from '../models/InterHospitalRequest';
import Hospital from '../models/Hospital';
import { OrganZKPService } from '../services/OrganZKPService';
import crypto from 'crypto';

/**
 * Controller for Hospital A (Donor Hospital) operations
 */
export class DonorHospitalController {
  
  /**
   * Register a new donor and generate ZKP proof
   * POST /api/hospital-a/donors
   */
  static async registerDonor(req: Request, res: Response) {
    try {
      const {
        hospitalId,
        donorData, // Encrypted sensitive data
        medicalInfo,
        legalConsent
      } = req.body;
      
      // Validate input
      if (!hospitalId || !donorData || !medicalInfo || !legalConsent) {
        return res.status(400).json({ message: 'Missing required fields' });
      }
      
      // Generate ZKP proof
      const zkpProof = OrganZKPService.generateDonorProof({
        organType: medicalInfo.organType,
        bloodGroup: medicalInfo.bloodGroup,
        organFunctionScore: medicalInfo.organFunctionScore,
        infectionTestResults: medicalInfo.infectionTestResults,
        legalConsent
      }, hospitalId);
      
      // Create public metadata (what can be shared)
      const publicMetadata = {
        organType: medicalInfo.organType,
        bloodGroupCompatible: zkpProof.eligible,
        eligibilityScore: zkpProof.eligible ? medicalInfo.organFunctionScore : 0,
        availabilityTimestamp: new Date(),
        hospitalId
      };
      
      // Create donor record
      const donorRecord = new DonorRecord({
        hospitalId,
        donorId: `DONOR_${Date.now()}`,
        encryptedData: donorData,
        medicalInfo,
        publicMetadata,
        zkpProof: {
          commitment: zkpProof.commitment,
          proof: zkpProof.proof,
          proofId: zkpProof.proofId,
          generatedAt: zkpProof.generatedAt
        },
        legalConsent,
        consentTimestamp: legalConsent ? new Date() : undefined,
        status: zkpProof.eligible ? 'AVAILABLE' : 'WITHDRAWN'
      });
      
      await donorRecord.save();
      
      return res.status(201).json({
        message: 'Donor registered successfully',
        proofId: zkpProof.proofId,
        eligible: zkpProof.eligible,
        publicMetadata,
        // NOTE: Sensitive data NOT included in response
      });
    } catch (error: any) {
      console.error('Error registering donor:', error);
      return res.status(500).json({ message: 'Failed to register donor', error: error.message });
    }
  }
  
  /**
   * Get all available donor proofs (public metadata only)
   * GET /api/hospital-a/donors/available
   */
  static async getAvailableDonors(req: Request, res: Response) {
    try {
      const { organType, bloodGroup } = req.query;
      
      const query: any = { status: 'AVAILABLE' };
      if (organType) query['medicalInfo.organType'] = organType;
      if (bloodGroup) query['medicalInfo.bloodGroup'] = bloodGroup;
      
      const donors = await DonorRecord.find(query).select('publicMetadata zkpProof.proofId zkpProof.generatedAt createdAt');
      
      return res.json({
        count: donors.length,
        donors: donors.map(d => ({
          proofId: d.zkpProof.proofId,
          metadata: d.publicMetadata,
          proofGeneratedAt: d.zkpProof.generatedAt,
          registeredAt: d.createdAt
        }))
      });
    } catch (error: any) {
      console.error('Error fetching donors:', error);
      return res.status(500).json({ message: 'Failed to fetch donors', error: error.message });
    }
  }
  
  /**
   * Review inter-hospital request
   * GET /api/hospital-a/requests
   */
  static async getIncomingRequests(req: Request, res: Response) {
    try {
      const { hospitalId } = req.query;
      
      if (!hospitalId) {
        return res.status(400).json({ message: 'Hospital ID required' });
      }
      
      const requests = await InterHospitalRequest.find({
        'donorHospital.hospitalId': hospitalId,
        status: { $in: ['PENDING', 'UNDER_REVIEW'] }
      }).sort({ requestTimestamp: -1 });
      
      return res.json({
        count: requests.length,
        requests
      });
    } catch (error: any) {
      console.error('Error fetching requests:', error);
      return res.status(500).json({ message: 'Failed to fetch requests', error: error.message });
    }
  }
  
  /**
   * Approve/Reject inter-hospital request
   * POST /api/hospital-a/requests/:requestId/review
   */
  static async reviewRequest(req: Request, res: Response) {
    try {
      const { requestId } = req.params;
      const { hospitalId, decision, reviewNotes, reviewedBy } = req.body;
      
      if (!decision || !['APPROVED', 'REJECTED'].includes(decision)) {
        return res.status(400).json({ message: 'Invalid decision. Must be APPROVED or REJECTED' });
      }
      
      const request = await InterHospitalRequest.findOne({ requestId });
      
      if (!request) {
        return res.status(404).json({ message: 'Request not found' });
      }
      
      if (!request.donorHospital || request.donorHospital.hospitalId !== hospitalId) {
        return res.status(403).json({ message: 'Unauthorized to review this request' });
      }
      
      // Update request status
      request.status = decision;
      request.reviewedBy = reviewedBy;
      request.reviewTimestamp = new Date();
      request.reviewNotes = reviewNotes;
      
      if (decision === 'APPROVED') {
        // Generate approval token
        const approvalToken = crypto.randomBytes(32).toString('hex');
        
        request.approval = {
          approved: true,
          approvedBy: reviewedBy,
          approvalTimestamp: new Date(),
          remarks: reviewNotes
        };
        
        // Fetch donor data for ZKP-protected sharing
        const donorRecord = await DonorRecord.findOne({ 
          'zkpProof.proofId': request.donorProofId 
        });
        
        if (donorRecord) {
          // Create ZKP-protected data package (NO SENSITIVE DATA)
          // Only share what's necessary for coordination, NOT medical details
          const zkpProtectedData = {
            // Only public metadata that doesn't reveal identity
            donorProofId: request.donorProofId,
            organAvailability: true, // Just confirmation, not details
            compatibilityScore: 85, // Generic score, not actual medical data
            availabilityWindow: '24-48 hours', // Time window, not specific timestamp
            coordinationContact: 'Use secure channel', // No direct contact info
            // NO: names, addresses, detailed medical history, specific lab results
            zkpVerified: true,
            verificationTimestamp: new Date()
          };
          
          // Encrypt with requesting hospital's public key (simplified)
          const encryptedPayload = Buffer.from(JSON.stringify(zkpProtectedData)).toString('base64');
          
          request.sharedData = {
            encryptedPayload,
            encryptionMethod: 'base64-zkp-protected',
            sharedAt: new Date()
          };
          
          // Update donor status
          donorRecord.status = 'ALLOCATED';
          await donorRecord.save();
        }
      }
      
      await request.save();
      
      // Update hospital statistics based on decision
      if (decision === 'APPROVED') {
        await Hospital.findOneAndUpdate(
          { hospitalId: request.requestingHospital?.hospitalId },
          { $inc: { 'statistics.successfulExchanges': 1 } }
        );
        await Hospital.findOneAndUpdate(
          { hospitalId: request.donorHospital.hospitalId },
          { $inc: { 'statistics.successfulExchanges': 1 } }
        );
      } else {
        await Hospital.findOneAndUpdate(
          { hospitalId: request.requestingHospital?.hospitalId },
          { $inc: { 'statistics.failedExchanges': 1 } }
        );
        await Hospital.findOneAndUpdate(
          { hospitalId: request.donorHospital.hospitalId },
          { $inc: { 'statistics.failedExchanges': 1 } }
        );
      }
      
      return res.json({
        message: `Request ${decision.toLowerCase()} successfully`,
        requestId: request.requestId,
        status: request.status,
        approval: request.approval
      });
    } catch (error: any) {
      console.error('Error reviewing request:', error);
      return res.status(500).json({ message: 'Failed to review request', error: error.message });
    }
  }
}
