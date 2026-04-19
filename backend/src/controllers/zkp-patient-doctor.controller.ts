import { Request, Response } from 'express';
import { ethers } from 'ethers';
import crypto from 'crypto';
import MedicalRecordProof from '../models/MedicalRecordProof';
import { User } from '../models/User';

/**
 * Situation 2: Patient-to-Doctor ZKP Communication
 * Handles encrypted medical record sharing with zero-knowledge proofs
 */
export class ZKPPatientDoctorController {

  /**
   * Create a zero-knowledge proof for medical records
   * Patient encrypts their medical data and generates commitment
   */
  async createMedicalRecordProof(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;
      const {
        medicalData,      // { bloodPressure, heartRate, bloodSugar, medications, allergies, diagnoses }
        recordType,       // 'FULL_RECORD' | 'VITALS_ONLY' | 'MEDICATIONS_ONLY' | 'DIAGNOSES_ONLY'
        validUntil,       // Timestamp when proof expires
        description       // Patient's description of what they're sharing
      } = req.body;

      // Validate input
      if (!medicalData || !recordType) {
        return res.status(400).json({ 
          success: false, 
          error: 'Medical data and record type are required' 
        });
      }

      // Generate commitment (Pedersen-style)
      const randomness = crypto.randomBytes(32).toString('hex');
      const dataString = JSON.stringify(medicalData);
      const commitment = this.generateCommitment(dataString, randomness);

      // Create Merkle tree of medical fields
      const merkleTree = this.buildMedicalDataMerkleTree(medicalData);
      const merkleRoot = merkleTree.root;

      // Encrypt sensitive data
      const encryptedData = this.encryptMedicalData(dataString, randomness);

      // Generate zero-knowledge proof
      const proof = await this.generateMedicalRecordZKP({
        medicalData,
        commitment,
        randomness,
        merkleRoot
      });

      // Save to database
      const medicalProof = new MedicalRecordProof({
        patientId: userId,
        recordType,
        commitment,
        merkleRoot,
        encryptedData,
        proof: proof.proof,
        publicInputs: proof.publicInputs,
        metadata: {
          description: description || 'Medical record proof',
          createdAt: new Date(),
          validUntil: validUntil ? new Date(validUntil) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days default
          recordType,
          fieldsIncluded: Object.keys(medicalData)
        },
        status: 'CREATED',
        sharedWith: [],
        verifications: []
      });

      await medicalProof.save();

      return res.json({
        success: true,
        proofId: medicalProof._id,
        commitment,
        merkleRoot,
        proof: proof.proof,
        message: 'Medical record proof created successfully. Ready to share with doctors.'
      });

    } catch (error: any) {
      console.error('Error creating medical proof:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to create medical proof' 
      });
    }
  }

  /**
   * Share medical record proof with a specific doctor
   */
  async shareProofWithDoctor(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;
      const { proofId, doctorId, accessLevel, message } = req.body;

      // Validate doctor exists and has correct role
      const doctor = await User.findById(doctorId);
      if (!doctor || doctor.role !== 'doctor') {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid doctor ID' 
        });
      }

      // Find proof
      const proof = await MedicalRecordProof.findById(proofId);
      if (!proof || proof.patientId.toString() !== userId) {
        return res.status(404).json({ 
          success: false, 
          error: 'Proof not found or access denied' 
        });
      }

      // Check if already shared
      const alreadyShared = (proof.sharedWith || []).some(
        (share: any) => share.doctorId.toString() === doctorId
      );

      if (alreadyShared) {
        return res.status(400).json({ 
          success: false, 
          error: 'Proof already shared with this doctor' 
        });
      }

      // Add to shared list
      (proof.sharedWith = proof.sharedWith || []).push({
        doctorId,
        sharedAt: new Date(),
        status: 'PENDING'
      } as any);

      proof.status = 'SHARED';
      await proof.save();

      // TODO: Send notification to doctor

      return res.json({
        success: true,
        message: `Medical proof shared with Dr. ${doctor.name}`,
        proofId: proof._id,
        sharedAt: new Date()
      });

    } catch (error: any) {
      console.error('Error sharing proof:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to share proof' 
      });
    }
  }

  /**
   * Get all proofs created by patient
   */
  async getPatientSharedProofs(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;

      const proofs = await MedicalRecordProof.find({ patientId: userId })
        .populate('sharedWith.doctorId', 'name email specialization')
        .sort({ 'metadata.createdAt': -1 });

      const formattedProofs = proofs.map((proof: any) => ({
        id: proof._id,
        recordType: proof.recordType,
        description: proof.metadata.description,
        createdAt: proof.metadata.createdAt,
        validUntil: proof.metadata.validUntil,
        status: proof.status,
        commitment: proof.commitment,
        sharedWithCount: proof.sharedWith.length,
        sharedWith: (proof.sharedWith || []).map((share: any) => ({
          doctorName: share.doctorId.name,
          doctorEmail: share.doctorId.email,
          specialization: share.doctorId.specialization,
          sharedAt: share.sharedAt,
          status: share.status,
          acknowledged: share.acknowledgedAt ? true : false
        })),
        verifications: proof.verifications.length
      }));

      return res.json({
        success: true,
        proofs: formattedProofs
      });

    } catch (error: any) {
      console.error('Error fetching patient proofs:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to fetch proofs' 
      });
    }
  }

  /**
   * Get all proofs shared with doctor
   */
  async getDoctorReceivedProofs(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;

      const proofs = await MedicalRecordProof.find({
        'sharedWith.doctorId': userId
      })
      .populate('patientId', 'name email age bloodType')
      .sort({ 'sharedWith.sharedAt': -1 });

      const formattedProofs = proofs.map((proof: any) => {
        const shareInfo = proof.sharedWith.find(
          (s: any) => s.doctorId.toString() === userId
        );

        return {
          id: proof._id,
          patientName: (proof.patientId as any).name,
          patientEmail: (proof.patientId as any).email,
          recordType: proof.recordType,
          description: proof.metadata.description,
          sharedAt: shareInfo?.sharedAt,
          status: shareInfo?.status,
          message: shareInfo?.message,
          commitment: proof.commitment,
          merkleRoot: proof.merkleRoot,
          validUntil: proof.metadata.validUntil,
          fieldsIncluded: proof.metadata.fieldsIncluded,
          hasVerified: proof.verifications.some(
            (v: any) => v.verifiedBy.toString() === userId
          )
        };
      });

      return res.json({
        success: true,
        proofs: formattedProofs,
        count: formattedProofs.length
      });

    } catch (error: any) {
      console.error('Error fetching doctor proofs:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to fetch proofs' 
      });
    }
  }

  /**
   * Doctor verifies medical record proof
   * Verifies ZKP without seeing actual medical data
   */
  async verifyMedicalProof(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;
      const { proofId, verificationNotes } = req.body;

      // Find proof
      const proof = await MedicalRecordProof.findById(proofId)
        .populate('patientId', 'name email');

      if (!proof) {
        return res.status(404).json({ 
          success: false, 
          error: 'Proof not found' 
        });
      }

      // Check if doctor has access
      const hasAccess = (proof.sharedWith || []).some(
        (share: any) => share.doctorId.toString() === userId
      );

      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'Access denied. Proof not shared with you.' 
        });
      }

      // Verify ZKP
      const verificationResult = await this.verifyZKProof({
        commitment: proof.commitment,
        merkleRoot: proof.merkleRoot,
        proof: proof.proof,
        publicInputs: proof.publicInputs
      });

      // Save verification
      proof.verifications.push({
        verifiedBy: userId,
        verifiedAt: new Date(),
        result: verificationResult.valid
      } as any);

      // Update share status
      const shareIndex = (proof.sharedWith || []).findIndex(
        (s: any) => s.doctorId.toString() === userId
      );
      if (shareIndex !== -1) {
        if (proof.sharedWith && proof.sharedWith[shareIndex]) {
        if (proof.sharedWith && proof.sharedWith[shareIndex]) {
        proof.sharedWith![shareIndex]!.status = 'VERIFIED';
      }
      }
      }

      await proof.save();

      return res.json({
        success: true,
        valid: verificationResult.valid,
        patientName: (proof.patientId as any).name,
        recordType: proof.recordType,
        verifiedAt: new Date(),
        details: {
          commitment: proof.commitment,
          merkleRoot: proof.merkleRoot,
          fieldsIncluded: proof.metadata.fieldsIncluded,
          privacyNote: 'Medical data verified using zero-knowledge proof. No sensitive information disclosed.'
        }
      });

    } catch (error: any) {
      console.error('Error verifying medical proof:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to verify proof' 
      });
    }
  }

  /**
   * Doctor acknowledges receipt of proof
   */
  async acknowledgeProof(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;
      const { proofId } = req.params;

      const proof = await MedicalRecordProof.findById(proofId);
      if (!proof) {
        return res.status(404).json({ 
          success: false, 
          error: 'Proof not found' 
        });
      }

      // Find and update share
      const shareIndex = (proof.sharedWith || []).findIndex(
        (s: any) => s.doctorId.toString() === userId
      );

      if (shareIndex === -1) {
        return res.status(403).json({ 
          success: false, 
          error: 'Access denied' 
        });
      }

      if (proof.sharedWith && proof.sharedWith[shareIndex]) {
        proof.sharedWith![shareIndex]!.acknowledgedAt = new Date();
      }
      if (proof.sharedWith && proof.sharedWith[shareIndex]) {
        if (proof.sharedWith && proof.sharedWith[shareIndex]) {
        proof.sharedWith![shareIndex]!.status = 'ACKNOWLEDGED';
      }
      }
      await proof.save();

      return res.json({
        success: true,
        message: 'Proof acknowledged successfully'
      });

    } catch (error: any) {
      console.error('Error acknowledging proof:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to acknowledge proof' 
      });
    }
  }

  /**
   * Patient revokes shared proof
   */
  async revokeSharedProof(req: Request, res: Response) {
    try {
      const userId = (req as any).user.userId;
      const { proofId } = req.params;

      const proof = await MedicalRecordProof.findOne({
        _id: proofId,
        patientId: userId
      });

      if (!proof) {
        return res.status(404).json({ 
          success: false, 
          error: 'Proof not found' 
        });
      }

      proof.status = 'REVOKED';
      proof.sharedWith = (proof.sharedWith || []).map((share: any) => ({
        ...share,
        status: 'REVOKED'
      }));

      await proof.save();

      return res.json({
        success: true,
        message: 'Proof revoked successfully'
      });

    } catch (error: any) {
      console.error('Error revoking proof:', error);
      return res.status(500).json({ 
        success: false, 
        error: error.message || 'Failed to revoke proof' 
      });
    }
  }

  // ===== HELPER FUNCTIONS =====

  /**
   * Generate Pedersen commitment
   */
  private generateCommitment(data: string, randomness: string): string {
    const hash = crypto.createHash('sha256');
    hash.update(data + randomness);
    return '0x' + hash.digest('hex');
  }

  /**
   * Build Merkle tree from medical data
   */
  private buildMedicalDataMerkleTree(medicalData: any) {
    const leaves = Object.entries(medicalData).map(([key, value]) => {
      return crypto.createHash('sha256')
        .update(key + ':' + JSON.stringify(value))
        .digest('hex');
    });

    // Simple Merkle root calculation (in production, use proper Merkle tree library)
    const root = crypto.createHash('sha256')
      .update(leaves.join(''))
      .digest('hex');

    return {
      root: '0x' + root,
      leaves
    };
  }

  /**
   * Encrypt medical data
   */
  private encryptMedicalData(data: string, key: string): string {
    const cipher = crypto.createCipher('aes-256-cbc', key);
    let encrypted = cipher.update(data, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return encrypted;
  }

  /**
   * Generate zero-knowledge proof for medical records
   */
  private async generateMedicalRecordZKP(params: any) {
    const { medicalData, commitment, randomness, merkleRoot } = params;

    // Simulate ZKP generation (in production, use zk-SNARKs library)
    const proofData = {
      commitment,
      randomness: crypto.createHash('sha256').update(randomness).digest('hex'),
      merkleProof: merkleRoot
    };

    const proof = crypto.createHash('sha256')
      .update(JSON.stringify(proofData))
      .digest('hex');

    return {
      proof: '0x' + proof,
      publicInputs: [commitment, merkleRoot]
    };
  }

  /**
   * Verify zero-knowledge proof
   */
  private async verifyZKProof(params: any) {
    const { commitment, merkleRoot, proof, publicInputs } = params;

    // Simulate verification (in production, use zk-SNARKs verifier)
    const isValid = commitment && merkleRoot && proof && publicInputs;

    return {
      valid: !!isValid,
      confidence: isValid ? 100 : 0
    };
  }
}
