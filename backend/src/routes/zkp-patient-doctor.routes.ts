import { Router } from 'express';
import { authenticateToken } from '../middleware/auth';
import { ZKPPatientDoctorController } from '../controllers/zkp-patient-doctor.controller';

const router = Router();
const controller = new ZKPPatientDoctorController();

/**
 * SITUATION 2: Patient-to-Doctor ZKP Communication
 * Patient shares medical records with doctor using zero-knowledge proofs
 */

// Patient creates encrypted medical record proof
router.post('/patient/create-medical-proof', 
  authenticateToken, 
  controller.createMedicalRecordProof
);

// Patient shares proof with specific doctor
router.post('/patient/share-with-doctor', 
  authenticateToken, 
  controller.shareProofWithDoctor
);

// Patient views all shared proofs
router.get('/patient/shared-proofs', 
  authenticateToken, 
  controller.getPatientSharedProofs
);

// Doctor receives shared proofs
router.get('/doctor/received-proofs', 
  authenticateToken, 
  controller.getDoctorReceivedProofs
);

// Doctor verifies and views medical proof
router.post('/doctor/verify-medical-proof', 
  authenticateToken, 
  controller.verifyMedicalProof
);

// Doctor acknowledges receipt
router.post('/doctor/acknowledge-proof/:proofId', 
  authenticateToken, 
  controller.acknowledgeProof
);

// Revoke shared proof (patient only)
router.delete('/patient/revoke-proof/:proofId', 
  authenticateToken, 
  controller.revokeSharedProof
);

export default router;
