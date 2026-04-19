"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const ZKProof_1 = require("../models/ZKProof");
const EHRUploadRecord_1 = require("../models/EHRUploadRecord");
const DonorPledge_1 = require("../models/DonorPledge");
const OrganRequest_1 = require("../models/OrganRequest");
const User_1 = require("../models/User");
const EHRConsent_1 = require("../models/EHRConsent");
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
        const totalEHRRecords = await EHRUploadRecord_1.EHRUploadRecord.countDocuments({
            doctorAddress: doctorAddress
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
            EHRUploadRecord_1.EHRUploadRecord.find({ doctorAddress: doctorAddress })
                .sort({ uploadedAt: -1 })
                .limit(3)
                .select('patientAddress recordType uploadedAt')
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
                timestamp: ehr.uploadedAt,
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching doctor dashboard stats:', error);
        return res.status(500).json({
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
        return res.json({
            success: true,
            data: {
                patients: formattedPatients,
                count: formattedPatients.length
            }
        });
    }
    catch (error) {
        logger_1.logger.error('Error searching patients:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to search patients',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/patients/suggested', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        if (!doctorAddress) {
            return res.status(401).json({
                success: false,
                message: 'Doctor address not found'
            });
        }
        const organRequests = await OrganRequest_1.OrganRequest.find({
            status: { $in: [constants_1.RequestStatus.PENDING, constants_1.RequestStatus.MATCHED] }
        })
            .sort({ createdAt: -1 })
            .limit(10)
            .select('patientAddress patientName age bloodType status updatedAt createdAt')
            .lean();
        const organPatientMap = new Map();
        for (const r of organRequests) {
            const walletAddress = String(r.patientAddress || '').toLowerCase();
            if (!walletAddress)
                continue;
            if (organPatientMap.has(walletAddress))
                continue;
            organPatientMap.set(walletAddress, {
                walletAddress,
                name: r.patientName || 'Patient',
                bloodType: constants_1.BLOOD_TYPE_NAMES[Number(r.bloodType)] || 'N/A',
                consentStatus: 'not_granted',
                lastUpdated: (r.updatedAt || r.createdAt || new Date()).toISOString(),
                source: 'organ_request',
                organRequestStatus: r.status,
                age: r.age
            });
        }
        const candidates = Array.from(organPatientMap.values());
        const now = Date.now();
        const hasActiveConsent = async (patientAddress) => {
            const consent = await EHRConsent_1.EHRConsent.findOne({
                patientAddress,
                doctorAddress,
                isActive: true
            })
                .select('expiresAt')
                .lean();
            if (!consent)
                return false;
            if (!consent.expiresAt)
                return true;
            const expires = new Date(consent.expiresAt).getTime();
            if (Number.isNaN(expires))
                return true;
            return expires > now;
        };
        const patientsWithConsentFlags = await Promise.all(candidates.map(async (p) => ({
            patient: p,
            hasConsent: await hasActiveConsent(p.walletAddress)
        })));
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching suggested patients:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch suggested patients',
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
        const normalizedPatient = patientAddress.toLowerCase();
        const patient = await User_1.User.findOne({
            walletAddress: normalizedPatient,
            role: constants_1.UserRole.PATIENT,
            verified: true
        });
        logger_1.logger.info(`Consent request sent from doctor ${doctorAddress} to patient ${normalizedPatient}`);
        if (patient) {
            websocket_1.websocketService.notifyConsentRequest(normalizedPatient, doctorAddress, req.user?.name || 'Doctor');
        }
        if (patient?.email) {
            try {
                const sent = await email_1.emailService.sendConsentRequestEmail(patient.email, patient.name || 'Patient', req.user?.name || 'Doctor', req.user?.hospitalId || 'Hospital');
                if (sent) {
                    logger_1.logger.info(`Consent request email sent to ${patient.email}`);
                }
                else {
                    logger_1.logger.warn(`Consent request email skipped for ${patient.email}`);
                }
            }
            catch (emailError) {
                logger_1.logger.warn(`Failed to send consent email: ${emailError}`);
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
    }
    catch (error) {
        logger_1.logger.error('Error requesting consent:', error);
        return res.status(500).json({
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching pending ZK proofs:', error);
        return res.status(500).json({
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching verified donors:', error);
        return res.status(500).json({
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
        const normalizedPatient = patientAddress.toLowerCase();
        const patient = await User_1.User.findOne({
            walletAddress: normalizedPatient,
            role: constants_1.UserRole.PATIENT,
            verified: true
        });
        const consent = await EHRConsent_1.EHRConsent.findOne({
            patientAddress: normalizedPatient,
            doctorAddress: doctorAddress,
            isActive: true
        }).lean();
        const isExpired = (expiresAt) => {
            if (!expiresAt)
                return false;
            const expires = new Date(expiresAt).getTime();
            if (Number.isNaN(expires))
                return false;
            return expires <= Date.now();
        };
        const hasConsent = Boolean(consent) && !isExpired(consent?.expiresAt);
        const recordQuery = { patientAddress: normalizedPatient };
        if (!hasConsent) {
            recordQuery.doctorAddress = doctorAddress;
        }
        const ehrRecords = await EHRUploadRecord_1.EHRUploadRecord.find(recordQuery)
            .sort({ uploadedAt: -1 })
            .limit(50)
            .lean();
        const sanitized = (ehrRecords || []).map((r) => {
            const { _id, encryptedFile, encryptionKey, encryptionIv, encryptionTag, ...rest } = r;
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
    }
    catch (error) {
        logger_1.logger.error('Error fetching patient EHR:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch EHR records',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/donors', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const { page = 1, limit = 10, bloodType, organType } = req.query;
        console.log(`[DOCTOR API] 🔍 Fetching donors list - Filters: bloodType=${bloodType}, organType=${organType}`);
        const query = { status: constants_1.DonorStatus.VERIFIED };
        if (bloodType && bloodType !== 'all') {
            query.bloodType = parseInt(bloodType);
            console.log(`[DOCTOR API] 🩸 Blood type filter: ${query.bloodType}`);
        }
        if (organType && organType !== 'all') {
            query.organs = parseInt(organType);
            console.log(`[DOCTOR API] 🫀 Organ type filter: ${query.organs}`);
        }
        console.log(`[DOCTOR API] 🔍 Query:`, JSON.stringify(query));
        const donors = await DonorPledge_1.DonorPledge.find(query)
            .sort({ createdAt: -1 })
            .limit(Number(limit))
            .skip((Number(page) - 1) * Number(limit))
            .lean();
        const total = await DonorPledge_1.DonorPledge.countDocuments(query);
        console.log(`[DOCTOR API] ✅ Found ${donors.length} donors (total: ${total})`);
        if (donors.length > 0) {
            console.log(`[DOCTOR API] 👀 First donor sample:`, {
                id: donors[0]?._id,
                status: donors[0]?.status,
                bloodType: donors[0]?.bloodType,
                organs: donors[0]?.organs || []
            });
        }
        const bloodTypeToString = (bt) => {
            const types = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
            return types[bt] || 'Unknown';
        };
        const organTypeToString = (ot) => {
            const organs = ['Heart', 'Liver', 'Kidney', 'Lungs', 'Pancreas'];
            return organs[ot] || 'Unknown';
        };
        const getAgeRange = (age) => {
            if (age < 18)
                return '<18';
            if (age < 30)
                return '18-29';
            if (age < 50)
                return '30-49';
            if (age < 65)
                return '50-64';
            return '65+';
        };
        const transformedDonors = donors.map((donor) => ({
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
    }
    catch (error) {
        console.error('❌ Error fetching donors:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch donors',
            error: error.message
        });
    }
});
router.get('/allocation-history', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const doctorAddress = req.user?.walletAddress;
        if (!doctorAddress) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized: Doctor address not found'
            });
        }
        console.log(`[DOCTOR API] Fetching allocation history for: ${doctorAddress}`);
        const { OrganAllocation } = await Promise.resolve().then(() => __importStar(require('../models/OrganAllocation')));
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
        const bloodTypeToString = (bt) => {
            const types = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
            return types[bt] || 'Unknown';
        };
        const organTypeToString = (ot) => {
            const organs = ['Heart', 'Liver', 'Kidney', 'Lungs', 'Pancreas'];
            return organs[ot] || 'Unknown';
        };
        const getStatusString = (status) => {
            if (status === 'completed')
                return 'Completed';
            if (status === 'cancelled')
                return 'Cancelled';
            return 'In Progress';
        };
        const transformedAllocations = allocations.map((alloc) => ({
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
    }
    catch (error) {
        console.error('❌ Error fetching allocation history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch allocation history',
            error: error.message
        });
    }
});
exports.default = router;
//# sourceMappingURL=doctor.js.map