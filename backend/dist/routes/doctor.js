"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const ZKProof_1 = require("../models/ZKProof");
const EHRRecord_1 = require("../models/EHRRecord");
const DonorPledge_1 = require("../models/DonorPledge");
const User_1 = require("../models/User");
const logger_1 = require("../utils/logger");
const websocket_1 = require("../services/websocket");
const email_1 = require("../services/email");
const router = express_1.default.Router();
router.get('/dashboard/stats', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        if (!doctorAddress) {
            res.status(401).json({ success: false, message: 'Doctor address not found' });
            return;
        }
        const totalPatients = await User_1.User.countDocuments({
            role: constants_1.UserRole.PATIENT,
            verified: true
        });
        const totalEHRRecords = await EHRRecord_1.EHRRecord.countDocuments({
            uploadedBy: doctorAddress
        });
        const totalZKProofs = await ZKProof_1.ZKProof.countDocuments({
            verifiedBy: doctorAddress,
            verified: true
        });
        const totalMatches = await DonorPledge_1.DonorPledge.countDocuments({
            status: 'active',
            verifiedBy: doctorAddress
        });
        const recentActivity = await Promise.all([
            EHRRecord_1.EHRRecord.find({ uploadedBy: doctorAddress })
                .sort({ createdAt: -1 })
                .limit(3)
                .select('patientAddress recordType createdAt')
                .lean(),
            ZKProof_1.ZKProof.find({ verifiedBy: doctorAddress, verified: true })
                .sort({ verifiedAt: -1 })
                .limit(3)
                .select('patientAddress proofType verifiedAt')
                .lean(),
            User_1.User.find({ role: constants_1.UserRole.PATIENT })
                .sort({ createdAt: -1 })
                .limit(3)
                .select('walletAddress name createdAt')
                .lean()
        ]);
        const [ehrUploads, zkpVerifications, consentsGranted] = recentActivity;
        const formattedActivity = [
            ...ehrUploads.map((ehr) => ({
                type: 'ehr_upload',
                description: `EHR ${ehr.recordType || 'record'} uploaded for patient ${ehr.patientAddress.slice(0, 6)}...`,
                timestamp: ehr.createdAt,
                icon: '📄'
            })),
            ...zkpVerifications.map((zkp) => ({
                type: 'zkp_verified',
                description: `ZK proof verified for patient ${zkp.patientAddress.slice(0, 6)}...`,
                timestamp: zkp.verifiedAt,
                icon: '🛡️'
            })),
            ...consentsGranted.map((consent) => ({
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching doctor dashboard stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch dashboard statistics',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/patients/search', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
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
        const patients = await User_1.User.find({
            role: constants_1.UserRole.PATIENT,
            verified: true,
            $or: [
                { walletAddress: { $regex: query, $options: 'i' } },
                { name: { $regex: query, $options: 'i' } }
            ]
        })
            .select('walletAddress name email createdAt')
            .limit(20)
            .lean();
        const formattedPatients = patients.map((patient) => ({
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
    }
    catch (error) {
        logger_1.logger.error('Error searching patients:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search patients',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.post('/consent/request', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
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
        const patient = await User_1.User.findOne({
            walletAddress: patientAddress.toLowerCase(),
            role: constants_1.UserRole.PATIENT,
            verified: true
        });
        if (!patient) {
            res.status(404).json({
                success: false,
                message: 'Patient not found'
            });
            return;
        }
        logger_1.logger.info(`Consent request sent from doctor ${doctorAddress} to patient ${patientAddress}`);
        websocket_1.websocketService.notifyConsentRequest(patientAddress.toLowerCase(), doctorAddress, req.user?.name || 'Doctor');
        if (patient.email) {
            try {
                await email_1.emailService.sendConsentRequestEmail(patient.email, patient.name || 'Patient', req.user?.name || 'Doctor', req.user?.hospitalId || 'Hospital');
                logger_1.logger.info(`Consent request email sent to ${patient.email}`);
            }
            catch (emailError) {
                logger_1.logger.warn(`Failed to send consent email: ${emailError}`);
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
    }
    catch (error) {
        logger_1.logger.error('Error requesting consent:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to request consent',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/zkp/pending', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const pendingProofs = await ZKProof_1.ZKProof.find({
            verified: false,
            verifiedBy: { $exists: false }
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .lean();
        const formattedProofs = pendingProofs.map((proof) => ({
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching pending ZK proofs:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch pending proofs',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/donors/verified', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const { bloodType, organType } = req.query;
        const query = {
            status: 'active'
        };
        if (bloodType && bloodType !== 'all') {
            query.bloodType = bloodType;
        }
        if (organType && organType !== 'all') {
            query.organType = organType;
        }
        const donors = await DonorPledge_1.DonorPledge.find(query)
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();
        const formattedDonors = donors.map((donor, index) => ({
            donorId: `DON-${String(index + 1).padStart(3, '0')}`,
            bloodType: donor.bloodType,
            organs: donor.organs || [],
            ageRange: `${Math.floor(donor.age / 5) * 5}-${Math.floor(donor.age / 5) * 5 + 5}`,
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching verified donors:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch donors',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/ehr/patient/:patientAddress', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const { patientAddress } = req.params;
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        if (!patientAddress) {
            res.status(400).json({ success: false, message: 'Patient address is required' });
            return;
        }
        const patient = await User_1.User.findOne({
            walletAddress: patientAddress.toLowerCase(),
            role: constants_1.UserRole.PATIENT,
            verified: true
        });
        if (!patient) {
            res.status(404).json({
                success: false,
                message: 'Patient not found'
            });
            return;
        }
        const ehrRecords = await EHRRecord_1.EHRRecord.find({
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching patient EHR:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch EHR records',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
exports.default = router;
//# sourceMappingURL=doctor.js.map