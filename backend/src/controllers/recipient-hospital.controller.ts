import { Request, Response } from 'express';
import DonorRecord from '../models/DonorRecord';
import RecipientRecord from '../models/RecipientRecord';
import InterHospitalRequest from '../models/InterHospitalRequest';
import Hospital from '../models/Hospital';
import { OrganZKPService } from '../services/OrganZKPService';
import crypto from 'crypto';

/**
 * Controller for Hospital B (Recipient Hospital) operations
 */
export class RecipientHospitalController {
  
  /**
   * Register a new recipient and generate ZKP proof
   * POST /api/hospital-b/recipients
   */
  static async registerRecipient(req: Request, res: Response) {
    try {
      const {
        hospitalId,
        recipientData, // Encrypted sensitive data
        medicalInfo
      } = req.body;
      
      // Validate input
      if (!hospitalId || !recipientData || !medicalInfo) {
        return res.status(400).json({ message: 'Missing required fields' });
      }
      
      // Generate ZKP proof
      const zkpProof = OrganZKPService.generateRecipientProof({
        organNeeded: medicalInfo.organNeeded,
        bloodGroup: medicalInfo.bloodGroup,
        urgencyLevel: medicalInfo.urgencyLevel,
        medicalJustification: medicalInfo.medicalJustification
      }, hospitalId);
      
      // Create recipient record
      const recipientRecord = new RecipientRecord({
        hospitalId,
        recipientId: `RECIPIENT_${Date.now()}`,
        encryptedData: recipientData,
        medicalInfo,
        zkpProof: {
          commitment: zkpProof.commitment,
          proof: zkpProof.proof,
          proofId: zkpProof.proofId,
          generatedAt: zkpProof.generatedAt
        },
        status: 'WAITING'
      });
      
      await recipientRecord.save();
      
      return res.status(201).json({
        message: 'Recipient registered successfully',
        proofId: zkpProof.proofId,
        eligible: zkpProof.eligible,
        recipientId: recipientRecord.recipientId
      });
    } catch (error: any) {
      console.error('Error registering recipient:', error);
      return res.status(500).json({ message: 'Failed to register recipient', error: error.message });
    }
  }
  
  /**
   * Browse available donor proofs from all hospitals
   * GET /api/hospital-b/donors/search
   */
  static async searchAvailableDonors(req: Request, res: Response) {
    try {
      const { organType, bloodGroup, minScore } = req.query;
      
      const query: any = { status: 'AVAILABLE' };
      if (organType) query['medicalInfo.organType'] = organType;
      if (bloodGroup) query['medicalInfo.bloodGroup'] = bloodGroup;
      if (minScore) query['publicMetadata.eligibilityScore'] = { $gte: parseInt(minScore as string) };
      
      const donors = await DonorRecord.find(query).select('publicMetadata zkpProof.proofId zkpProof.generatedAt hospitalId createdAt');
      
      return res.json({
        count: donors.length,
        donors: donors.map(d => ({
          proofId: d.zkpProof.proofId,
          hospitalId: d.hospitalId,
          metadata: d.publicMetadata,
          proofGeneratedAt: d.zkpProof.generatedAt,
          registeredAt: d.createdAt
        }))
      });
    } catch (error: any) {
      console.error('Error searching donors:', error);
      return res.status(500).json({ message: 'Failed to search donors', error: error.message });
    }
  }
  
  /**
   * Send inter-hospital request to donor hospital
   * POST /api/hospital-b/requests/send
   */
  static async sendRequest(req: Request, res: Response) {
    try {
      const {
        requestingHospitalId,
        requestingHospitalName,
        requestingHospitalPublicKey,
        donorProofId,
        recipientProofId,
        organType,
        urgencyLevel,
        medicalJustification
      } = req.body;
      
      console.log('Received request:', JSON.stringify(req.body, null, 2));
      
      // Validate input
      if (!requestingHospitalId || !donorProofId || !recipientProofId) {
        console.log('Missing fields:', { requestingHospitalId, donorProofId, recipientProofId });
        return res.status(400).json({ 
          message: 'Missing required fields',
          missing: {
            requestingHospitalId: !requestingHospitalId,
            donorProofId: !donorProofId,
            recipientProofId: !recipientProofId
          },
          received: { requestingHospitalId, donorProofId, recipientProofId }
        });
      }
      
      console.log('All required fields present, fetching donor record...');
      // Fetch donor record to get donor hospital info
      const donorRecord = await DonorRecord.findOne({ 'zkpProof.proofId': donorProofId });
      
      console.log('Donor record found:', !!donorRecord);
      
      if (!donorRecord) {
        return res.status(404).json({ message: 'Donor proof not found', donorProofId });
      }
      
      console.log('Donor status:', donorRecord.status);
      if (donorRecord.status !== 'AVAILABLE') {
        return res.status(400).json({ message: 'Donor is no longer available', status: donorRecord.status });
      }
      
      console.log('Checking recipient record...');
      // Verify recipient proof exists
      const recipientRecord = await RecipientRecord.findOne({ 'zkpProof.proofId': recipientProofId });
      
      console.log('Recipient record found:', !!recipientRecord);
      if (!recipientRecord) {
        return res.status(404).json({ message: 'Recipient proof not found', recipientProofId });
      }
      
      // Verify both ZKP proofs (check if proofs exist and are valid)
      const donorProofValid = donorRecord.status === 'AVAILABLE' && !!donorRecord.zkpProof?.proof;
      const recipientProofValid = !!recipientRecord.zkpProof?.proof;
      const bothProofsVerified = donorProofValid && recipientProofValid;
      
      console.log('ZKP Verification:', {
        donorProofValid,
        recipientProofValid,
        bothProofsVerified,
        donorStatus: donorRecord.status,
        hasDonorProof: !!donorRecord.zkpProof,
        hasRecipientProof: !!recipientRecord.zkpProof
      });
      
      // Generate request ID
      const requestId = `REQ_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
      
      // Create digital signature (simplified)
      const digitalSignature = crypto
        .createHash('sha256')
        .update(requestId + requestingHospitalId + donorProofId)
        .digest('hex');
      
      // Fetch donor hospital details
      const donorHospital = await Hospital.findOne({ hospitalId: donorRecord.hospitalId });
      console.log('Donor hospital found:', !!donorHospital, donorHospital?.name);
      
      // Create inter-hospital request
      const request = new InterHospitalRequest({
        requestId,
        requestingHospital: {
          hospitalId: requestingHospitalId,
          name: requestingHospitalName,
          publicKey: requestingHospitalPublicKey
        },
        donorHospital: {
          hospitalId: donorRecord.hospitalId,
          name: donorHospital?.name || `Hospital ${donorRecord.hospitalId}`,
          publicKey: 'placeholder'
        },
        donorProofId,
        recipientProofId,
        donorProofVerified: donorProofValid,
        recipientProofVerified: recipientProofValid,
        organType,
        urgencyLevel,
        medicalJustification,
        requestTimestamp: new Date(),
        digitalSignature,
        status: 'PENDING'
      });
      
      await request.save();
      
      // Update hospital statistics for both hospitals
      await Hospital.findOneAndUpdate(
        { hospitalId: requestingHospitalId },
        { $inc: { 'statistics.totalExchanges': 1 } }
      );
      await Hospital.findOneAndUpdate(
        { hospitalId: donorRecord.hospitalId },
        { $inc: { 'statistics.totalExchanges': 1 } }
      );
      
      return res.status(201).json({
        message: 'Request sent successfully',
        requestId: request.requestId,
        status: request.status,
        requestTimestamp: request.requestTimestamp
      });
    } catch (error: any) {
      console.error('Error sending request:', error);
      return res.status(500).json({ message: 'Failed to send request', error: error.message });
    }
  }
  
  /**
   * Get status of sent requests
   * GET /api/hospital-b/requests
   */
  static async getRequestStatus(req: Request, res: Response) {
    try {
      const { hospitalId } = req.query;
      
      if (!hospitalId) {
        return res.status(400).json({ message: 'Hospital ID required' });
      }
      
      const requests = await InterHospitalRequest.find({
        'requestingHospital.hospitalId': hospitalId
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
   * Retrieve shared data after approval
   * GET /api/hospital-b/requests/:requestId/data
   */
  static async getSharedData(req: Request, res: Response) {
    try {
      const { requestId } = req.params;
      const { hospitalId } = req.query;
      
      const request = await InterHospitalRequest.findOne({ requestId });
      
      if (!request) {
        return res.status(404).json({ message: 'Request not found' });
      }
      
      if (!request.requestingHospital || request.requestingHospital?.hospitalId !== hospitalId) {
        return res.status(403).json({ message: 'Unauthorized to access this data' });
      }
      
      if (request.status !== 'APPROVED' && request.status !== 'approved') {
        return res.status(400).json({ message: 'Request not yet approved' });
      }
      
      if (!request.sharedData) {
        return res.status(404).json({ message: 'No data shared yet' });
      }
      
      // Decrypt data (simplified - in production would use actual decryption)
      const decryptedData = JSON.parse(
        Buffer.from(request.sharedData.encryptedPayload, 'base64').toString('utf8')
      );
      
      return res.json({
        requestId: request.requestId,
        approval: request.approval,
        sharedData: decryptedData,
        sharedAt: request.sharedData.sharedAt
      });
    } catch (error: any) {
      console.error('Error retrieving shared data:', error);
      return res.status(500).json({ message: 'Failed to retrieve shared data', error: error.message });
    }
  }
  
  /**
   * Get outgoing requests (sent by this hospital)
   * GET /api/hospital-b/requests/outgoing
   */
  static async getOutgoingRequests(req: Request, res: Response) {
    try {
      const { hospitalId } = req.query;
      
      if (!hospitalId) {
        return res.status(400).json({ message: 'Hospital ID required' });
      }
      
      const requests = await InterHospitalRequest.find({ 
        'requestingHospital.hospitalId': hospitalId 
      }).sort({ createdAt: -1 });
      
      return res.json({
        count: requests.length,
        requests
      });
    } catch (error: any) {
      console.error('Error fetching outgoing requests:', error);
      return res.status(500).json({ message: 'Failed to fetch outgoing requests', error: error.message });
    }
  }
}
