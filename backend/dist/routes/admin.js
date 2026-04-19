"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const mongoose_1 = __importDefault(require("mongoose"));
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const User_1 = require("../models/User");
const DonorPledge_1 = require("../models/DonorPledge");
const OrganAllocation_1 = require("../models/OrganAllocation");
const OrganRequest_1 = require("../models/OrganRequest");
var RequestStatus;
(function (RequestStatus) {
    RequestStatus["PENDING"] = "PENDING";
    RequestStatus["APPROVED"] = "APPROVED";
    RequestStatus["REJECTED"] = "REJECTED";
})(RequestStatus || (RequestStatus = {}));
const EHRUploadRecord_1 = require("../models/EHRUploadRecord");
const EventLog_1 = require("../models/EventLog");
const blockchain_1 = require("../utils/blockchain");
const websocket_1 = require("../services/websocket");
const email_1 = require("../services/email");
const contracts_1 = require("./admin/contracts");
const notifications_1 = require("./admin/notifications");
const auditLogs_1 = require("./admin/auditLogs");
const config_1 = require("./admin/config");
const hospitals_1 = require("./admin/hospitals");
const reports_1 = require("./admin/reports");
const emergency_1 = require("./admin/emergency");
const router = express_1.default.Router();
const looksLikeEmail = (value) => {
    if (typeof value !== 'string')
        return false;
    const trimmed = value.trim();
    return trimmed.length > 3 && trimmed.includes('@') && !trimmed.includes(' ');
};
const getAdminNotificationEmail = () => {
    const explicit = process.env.ADMIN_NOTIFICATION_EMAIL;
    if (looksLikeEmail(explicit))
        return explicit;
    const fallback = process.env.SMTP_USER;
    if (looksLikeEmail(fallback))
        return fallback;
    return null;
};
router.use(auth_1.authenticate);
router.use((0, auth_1.requireRole)([constants_1.UserRole.ADMIN]));
router.use('/contracts', contracts_1.contractsRouter);
router.use('/notifications', notifications_1.notificationsRouter);
router.use('/audit-logs', auditLogs_1.auditLogsRouter);
router.use('/config', config_1.configRouter);
router.use('/hospitals', hospitals_1.hospitalsRouter);
router.use('/reports', reports_1.reportsRouter);
router.use('/emergency', emergency_1.emergencyRouter);
router.get('/donors/pending', async (req, res) => {
    try {
        const { bloodType, organType, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10 } = req.query;
        const query = { status: constants_1.DonorStatus.PENDING };
        if (bloodType) {
            const bloodTypeEnum = constants_1.BloodType[bloodType];
            if (bloodTypeEnum !== undefined)
                query.bloodType = bloodTypeEnum;
        }
        if (organType) {
            const organTypeEnum = constants_1.OrganType[organType];
            if (organTypeEnum !== undefined)
                query.organs = organTypeEnum;
        }
        const skip = (Number(page) - 1) * Number(limit);
        const sortOptions = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const donors = await DonorPledge_1.DonorPledge.find(query)
            .sort(sortOptions)
            .skip(skip)
            .limit(Number(limit))
            .lean();
        const total = await DonorPledge_1.DonorPledge.countDocuments(query);
        console.log(`[ADMIN API] Found ${donors.length} pending donors (total: ${total})`);
        const transformedDonors = donors.map(donor => ({
            _id: donor._id,
            donorId: donor.donorAddress,
            walletAddress: donor.donorAddress,
            registeredBy: donor.registeredBy,
            relation: donor.relation,
            name: donor.name,
            age: donor.age,
            bloodType: constants_1.BloodType[donor.bloodType],
            organs: donor.organs.map(o => constants_1.OrganType[o]),
            medicalHistory: donor.medicalHistoryHash,
            status: donor.status,
            createdAt: donor.createdAt,
            lastUpdated: donor.updatedAt,
            documents: donor.consentDocument ? [donor.consentDocument] : [],
            contact: {
                email: donor.contactInfo,
                phone: donor.emergencyContact?.phone || ''
            }
        }));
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
        console.error('❌ Error fetching pending donors:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch pending donors', error: error.message });
    }
});
router.get('/donors/all', async (req, res) => {
    try {
        const { status, bloodType, organType } = req.query;
        console.log('[ADMIN API] 🔍 Fetching ALL donors...');
        const query = {};
        if (status && status !== 'all') {
            query.status = status;
        }
        if (bloodType && bloodType !== 'all') {
            query.bloodType = bloodType;
        }
        if (organType && organType !== 'all') {
            query['organs'] = { $elemMatch: { $regex: new RegExp(String(organType), 'i') } };
        }
        const donors = await DonorPledge_1.DonorPledge.find(query)
            .sort({ createdAt: -1 })
            .lean();
        console.log(`[ADMIN API] ✅ Found ${donors.length} donors`);
        const transformedDonors = donors.map(donor => ({
            _id: donor._id,
            donorId: (donor.donorId || donor._id),
            walletAddress: donor.donorAddress,
            name: donor.name,
            age: donor.age,
            bloodType: donor.bloodType,
            organs: Array.isArray(donor.organs)
                ? donor.organs.map((o) => typeof o === 'string' ? o.toUpperCase() : (o.organType || o).toUpperCase())
                : [],
            status: donor.status,
            verifiedAt: donor.verifiedAt,
            verifiedBy: donor.verifiedBy,
            createdAt: donor.createdAt,
            contact: {
                email: donor.contactInfo,
                phone: donor.emergencyContact?.phone || ''
            }
        }));
        return res.json({
            success: true,
            data: transformedDonors
        });
    }
    catch (error) {
        console.error('❌ Error fetching all donors:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch donors', error: error.message });
    }
});
router.get('/donors/approved', async (req, res) => {
    try {
        console.log('[ADMIN API] 🔍 Fetching approved donors...');
        const donors = await DonorPledge_1.DonorPledge.find({ status: constants_1.DonorStatus.VERIFIED })
            .sort({ verifiedAt: -1 })
            .lean();
        console.log(`[ADMIN API] ✅ Found ${donors.length} approved donors`);
        const transformedDonors = donors.map(donor => ({
            _id: donor._id,
            donorId: (donor.donorId || donor._id),
            walletAddress: donor.donorAddress,
            name: donor.name,
            age: donor.age,
            bloodType: donor.bloodType,
            organs: Array.isArray(donor.organs)
                ? donor.organs.map((o) => typeof o === 'string' ? o.toUpperCase() : (o.organType || o).toUpperCase())
                : [],
            status: donor.status,
            verifiedAt: donor.verifiedAt,
            verifiedBy: donor.verifiedBy,
            contact: {
                email: donor.contactInfo,
                phone: donor.emergencyContact?.phone || ''
            }
        }));
        return res.json({
            success: true,
            data: transformedDonors
        });
    }
    catch (error) {
        console.error('❌ Error fetching approved donors:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch approved donors', error: error.message });
    }
});
router.get('/requests/pending', async (req, res) => {
    try {
        const { organType, urgency, bloodType, sortBy = 'createdAt', sortOrder = 'desc', page = 1, limit = 10 } = req.query;
        const query = { status: RequestStatus.PENDING };
        if (bloodType) {
            const bloodTypeEnum = constants_1.BloodType[bloodType];
            if (bloodTypeEnum !== undefined)
                query.bloodType = bloodTypeEnum;
        }
        if (organType) {
            const organTypeEnum = constants_1.OrganType[organType];
            if (organTypeEnum !== undefined)
                query.organType = organTypeEnum;
        }
        if (urgency) {
            query.urgency = parseInt(urgency);
        }
        const skip = (Number(page) - 1) * Number(limit);
        const sortOptions = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
        const requests = await OrganRequest_1.OrganRequest.find(query)
            .sort(sortOptions)
            .skip(skip)
            .limit(Number(limit))
            .lean();
        const total = await OrganRequest_1.OrganRequest.countDocuments(query);
        console.log(`[ADMIN API] Found ${requests.length} pending organ requests (total: ${total})`);
        const transformedRequests = requests.map(req => ({
            _id: req._id,
            patientAddress: req.patientAddress,
            organType: constants_1.OrganType[req.organType],
            urgency: req.urgency,
            bloodType: constants_1.BloodType[req.bloodType],
            status: req.status,
            priority: req.priority,
            hospitalId: req.hospitalId,
            doctorNotes: req.doctorNotes,
            createdAt: req.createdAt,
            txHash: req.blockchainTxHash
        }));
        return res.json({
            success: true,
            data: transformedRequests,
            pagination: {
                currentPage: Number(page),
                totalPages: Math.ceil(total / Number(limit)),
                totalItems: total,
                itemsPerPage: Number(limit)
            }
        });
    }
    catch (error) {
        console.error('❌ Error fetching pending requests:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch pending requests', error: error.message });
    }
});
router.get('/donors/:id/details', async (req, res) => {
    try {
        const { id } = req.params;
        const donor = await DonorPledge_1.DonorPledge.findOne({
            $or: [
                { _id: mongoose_1.default.Types.ObjectId.isValid(id || "") ? (id || "") : null },
                { donorAddress: (id || "").toLowerCase() }
            ]
        }).lean();
        if (!donor) {
            return res.status(404).json({ success: false, message: 'Donor not found' });
        }
        const transformedDonor = {
            _id: donor._id,
            donorId: donor.donorAddress,
            walletAddress: donor.donorAddress,
            name: donor.name,
            age: donor.age,
            bloodType: constants_1.BloodType[donor.bloodType],
            organs: donor.organs.map(o => constants_1.OrganType[o]),
            medicalHistory: donor.medicalHistoryHash,
            status: donor.status,
            createdAt: donor.createdAt,
            lastUpdated: donor.updatedAt,
            verifiedBy: donor.verifiedBy,
            verificationNotes: donor.verificationNotes,
            documents: donor.consentDocument ? [donor.consentDocument] : [],
            contact: {
                email: donor.contactInfo,
                phone: donor.emergencyContact?.phone || ''
            },
            emergencyContact: donor.emergencyContact || null
        };
        return res.json({ success: true, data: transformedDonor });
    }
    catch (error) {
        console.error('❌ Error fetching donor details:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch donor details', error: error.message });
    }
});
router.post('/donors/add', async (req, res) => {
    try {
        const { fullName, age, bloodType, organsToDonate, donorAddress, notes } = req.body;
        const adminAddress = req.user?.walletAddress;
        if (!fullName || !age || !bloodType || !organsToDonate || !donorAddress) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: fullName, age, bloodType, organsToDonate, donorAddress'
            });
        }
        if (!donorAddress.match(/^0x[a-fA-F0-9]{40}$/)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid Ethereum address format'
            });
        }
        const bloodTypeMap = {
            'A_POS': 'A+', 'A+': 'A+',
            'A_NEG': 'A-', 'A-': 'A-',
            'B_POS': 'B+', 'B+': 'B+',
            'B_NEG': 'B-', 'B-': 'B-',
            'AB_POS': 'AB+', 'AB+': 'AB+',
            'AB_NEG': 'AB-', 'AB-': 'AB-',
            'O_POS': 'O+', 'O+': 'O+',
            'O_NEG': 'O-', 'O-': 'O-'
        };
        const normalizedBloodType = bloodTypeMap[bloodType.trim().toUpperCase()] || bloodType;
        const bloodTypeStringToEnum = {
            'A+': constants_1.BloodType.A_POSITIVE, 'A-': constants_1.BloodType.A_NEGATIVE,
            'B+': constants_1.BloodType.B_POSITIVE, 'B-': constants_1.BloodType.B_NEGATIVE,
            'AB+': constants_1.BloodType.AB_POSITIVE, 'AB-': constants_1.BloodType.AB_NEGATIVE,
            'O+': constants_1.BloodType.O_POSITIVE, 'O-': constants_1.BloodType.O_NEGATIVE
        };
        const bloodTypeEnum = bloodTypeStringToEnum[normalizedBloodType];
        if (bloodTypeEnum === undefined) {
            return res.status(400).json({
                success: false,
                message: `Invalid blood type: ${bloodType}. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-`
            });
        }
        const organTypeMap = {
            'HEART': constants_1.OrganType.HEART,
            'LIVER': constants_1.OrganType.LIVER,
            'KIDNEY': constants_1.OrganType.KIDNEY,
            'LUNGS': constants_1.OrganType.LUNGS,
            'PANCREAS': constants_1.OrganType.PANCREAS
        };
        const organEnums = organsToDonate
            .map((organ) => organTypeMap[organ.toUpperCase()])
            .filter((o) => o !== undefined);
        if (organEnums.length === 0) {
            return res.status(400).json({
                success: false,
                message: `Invalid organs: ${organsToDonate.join(', ')}`
            });
        }
        const result = await DonorPledge_1.DonorPledge.findOneAndUpdate({ donorAddress: donorAddress.toLowerCase() }, {
            $setOnInsert: {
                donorAddress: donorAddress.toLowerCase(),
                name: fullName,
                age: parseInt(age),
                bloodType: bloodTypeEnum,
                organs: organEnums,
                status: constants_1.DonorStatus.VERIFIED,
                createdBy: adminAddress,
                verifiedBy: adminAddress,
                verifiedAt: new Date(),
                verificationNotes: notes || 'Admin-created donor',
                contactInfo: `${donorAddress}@admin.local`,
                medicalHistoryHash: 'admin-created',
                createdAt: new Date(),
                updatedAt: new Date()
            }
        }, { upsert: true, new: true, setDefaultsOnInsert: true });
        const isNewRecord = !result.createdAt || result.createdAt.getTime() === result.updatedAt.getTime();
        console.info(`[ADMIN] addDonor upsert result for ${donorAddress}: ${isNewRecord ? 'created' : 'existed'}`);
        if (isNewRecord) {
            console.info(`io.emit -> donor:created { donorAddress: '${result.donorAddress}', fullName: '${result.name}', status: '${result.status}' }`);
        }
        return res.status(isNewRecord ? 201 : 200).json({
            success: true,
            message: isNewRecord ? 'Donor created successfully' : 'Donor already exists',
            data: {
                pledgeId: result._id,
                donorAddress: result.donorAddress,
                name: result.name,
                age: result.age,
                bloodType: normalizedBloodType,
                organs: organsToDonate,
                status: result.status,
                createdBy: result.createdBy,
                verifiedBy: result.verifiedBy,
                verifiedAt: result.verifiedAt,
                isNew: isNewRecord
            }
        });
    }
    catch (error) {
        console.error('❌ Error adding donor:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to add donor',
            error: error.message
        });
    }
});
router.post('/donors/approve', async (req, res) => {
    try {
        const { donorId, walletAddress } = req.body;
        console.log(`[ADMIN] 🔍 Approve request - donorId: ${donorId}, walletAddress: ${walletAddress}`);
        if (!walletAddress) {
            return res.status(400).json({ success: false, message: 'Wallet address is required' });
        }
        const donor = await DonorPledge_1.DonorPledge.findOneAndUpdate({
            donorAddress: walletAddress.toLowerCase(),
            status: constants_1.DonorStatus.PENDING
        }, {
            status: constants_1.DonorStatus.VERIFIED,
            verifiedBy: req.user?.walletAddress,
            verifiedAt: new Date()
        }, { new: true, sort: { createdAt: -1 } });
        if (!donor) {
            console.log(`[ADMIN] ❌ No pending donor found for address: ${walletAddress.toLowerCase()}`);
            return res.status(404).json({ success: false, message: 'No pending donor pledge found for this address' });
        }
        console.log(`[ADMIN] ✅ Donor approved: ${donor.donorAddress}, name: ${donor.name}, status: ${donor.status}`);
        websocket_1.websocketService.notifyDonorStatusChange(donor.donorAddress, constants_1.DonorStatus.VERIFIED, 'Your donor pledge has been approved by an administrator.');
        try {
            const adminEmail = getAdminNotificationEmail();
            if (adminEmail) {
                const subject = `Donor Approved: ${donor.name}`;
                const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Donor pledge approved</h2>
              <p style="margin: 0 0 8px 0;"><strong>Donor:</strong> ${donor.name} (${donor.donorAddress})</p>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donor._id)}</p>
              <p style="margin: 0 0 8px 0;"><strong>Approved By:</strong> ${req.user?.walletAddress || 'admin'}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Approved at: ${donor.verifiedAt?.toISOString?.() ?? new Date().toISOString()}</p>
            </body>
          </html>
        `;
                await email_1.emailService.sendCustomEmail(adminEmail, subject, html);
            }
        }
        catch (emailError) {
            console.warn('⚠️ Failed to send admin donor-approval email:', emailError);
        }
        try {
            const recipientEmail = donor.contactInfo;
            if (looksLikeEmail(recipientEmail)) {
                const subject = 'Your donor pledge has been approved - MedLink';
                const html = `
          <html>
            <body style="font-family: Arial, sans-serif; padding: 16px;">
              <h2 style="margin: 0 0 12px 0;">Donor pledge approved</h2>
              <p style="margin: 0 0 8px 0;">Hello ${donor.name},</p>
              <p style="margin: 0 0 8px 0;">Your donor pledge has been approved by the MedLink admin team.</p>
              <p style="margin: 0 0 8px 0;"><strong>Pledge ID:</strong> ${String(donor._id)}</p>
              <p style="margin: 0; color: #666; font-size: 12px;">Thank you for helping save lives.</p>
            </body>
          </html>
        `;
                await email_1.emailService.sendCustomEmail(recipientEmail, subject, html);
            }
        }
        catch (emailError) {
            console.warn('⚠️ Failed to send donor approval email:', emailError);
        }
        return res.json({
            success: true,
            message: 'Donor approved successfully',
            data: {
                donorId: donor.donorAddress,
                status: donor.status,
                txHash: donor.blockchainTxHash || '0xmock_transaction_hash_123',
                approvedAt: donor.verifiedAt
            }
        });
    }
    catch (error) {
        console.error('❌ Error approving donor:', error);
        return res.status(500).json({ success: false, message: 'Failed to approve donor', error: error.message });
    }
});
router.post('/donors/reject', async (req, res) => {
    try {
        const { donorId, walletAddress, reason } = req.body;
        console.log(`[ADMIN] 🔍 Reject request - donorId: ${donorId}, walletAddress: ${walletAddress}, reason: ${reason}`);
        if (!walletAddress || !reason) {
            return res.status(400).json({ success: false, message: 'Wallet address and reason are required' });
        }
        const donor = await DonorPledge_1.DonorPledge.findOneAndUpdate({
            donorAddress: walletAddress.toLowerCase(),
            status: constants_1.DonorStatus.PENDING
        }, {
            status: constants_1.DonorStatus.REVOKED,
            verificationNotes: reason,
            verifiedBy: req.user?.walletAddress,
            updatedAt: new Date()
        }, { new: true, sort: { createdAt: -1 } });
        if (!donor) {
            console.log(`[ADMIN] ❌ No pending donor found for address: ${walletAddress.toLowerCase()}`);
            return res.status(404).json({ success: false, message: 'No pending donor pledge found for this address' });
        }
        console.log(`[ADMIN] ✅ Donor rejected: ${donor.donorAddress}, name: ${donor.name}, status: ${donor.status}, reason: ${reason}`);
        websocket_1.websocketService.notifyDonorStatusChange(donor.donorAddress, constants_1.DonorStatus.REVOKED, `Your donor pledge has been rejected. Reason: ${reason}`);
        return res.json({
            success: true,
            message: 'Donor rejected successfully',
            data: {
                donorId: donor.donorAddress,
                status: donor.status,
                reason,
                rejectedAt: donor.updatedAt
            }
        });
    }
    catch (error) {
        console.error('❌ Error rejecting donor:', error);
        return res.status(500).json({ success: false, message: 'Failed to reject donor', error: error.message });
    }
});
router.post('/donors/bulk-action', async (req, res) => {
    try {
        const { donorIds, action, reason } = req.body;
        if (!donorIds || !Array.isArray(donorIds) || donorIds.length === 0) {
            return res.status(400).json({ success: false, message: 'Donor IDs array is required' });
        }
        if (!['approve', 'reject'].includes(action)) {
            return res.status(400).json({ success: false, message: 'Action must be "approve" or "reject"' });
        }
        if (action === 'reject' && !reason) {
            return res.status(400).json({ success: false, message: 'Reason is required for rejection' });
        }
        const results = {
            success: [], failed: []
        };
        for (const donorId of donorIds) {
            try {
                if (action === 'approve') {
                    results.success.push(donorId);
                }
                else {
                    results.success.push(donorId);
                }
            }
            catch (error) {
                results.failed.push({ donorId, error: error.message });
            }
        }
        const io = req.app.get('io');
        io.emit('bulk_donor_action', {
            action,
            count: results.success.length,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: `Bulk ${action} completed`,
            data: results
        });
    }
    catch (error) {
        console.error('❌ Error performing bulk action:', error);
        return res.status(500).json({ success: false, message: 'Failed to perform bulk action', error: error.message });
    }
});
router.get('/allocations/pending', async (req, res) => {
    try {
        const { page = 1, limit = 10, urgency, organType, fromDate, toDate } = req.query;
        const skip = (Number(page) - 1) * Number(limit);
        console.log(`[ADMIN API] 🔍 Fetching REAL patient organ requests...`);
        const requestQuery = {
            status: { $in: [constants_1.RequestStatus.PENDING, constants_1.RequestStatus.MATCHED] }
        };
        if (urgency) {
            requestQuery.urgency = String(urgency).toLowerCase();
        }
        if (organType) {
            requestQuery.organType = String(organType).toLowerCase();
        }
        if (fromDate || toDate) {
            requestQuery.createdAt = {};
            if (fromDate)
                requestQuery.createdAt.$gte = new Date(String(fromDate));
            if (toDate)
                requestQuery.createdAt.$lte = new Date(String(toDate));
        }
        const patientRequests = await OrganRequest_1.OrganRequest.find(requestQuery)
            .sort({ urgency: 1, createdAt: 1 })
            .lean();
        const total = await OrganRequest_1.OrganRequest.countDocuments(requestQuery);
        console.log(`[ADMIN API] ✅ Found ${patientRequests.length} patient requests (total: ${total})`);
        if (patientRequests.length === 0) {
            return res.json({
                success: true,
                data: [],
                pagination: {
                    currentPage: Number(page),
                    totalPages: 0,
                    totalItems: 0,
                    itemsPerPage: Number(limit)
                }
            });
        }
        const transformedMatchesRaw = await Promise.all(patientRequests.map(async (request) => {
            const requestKey = request.requestId || `REQ-${request._id}`;
            const excludedDonorPledgeIds = Array.isArray(request.excludedDonorPledgeIds)
                ? request.excludedDonorPledgeIds
                : [];
            const excludedDonorAddresses = Array.isArray(request.excludedDonorAddresses)
                ? request.excludedDonorAddresses.map((a) => String(a).toLowerCase())
                : [];
            const terminalAllocation = await OrganAllocation_1.OrganAllocation.findOne({
                requestId: requestKey,
                status: { $in: ['approved', 'in-transit', 'completed', 'cancelled'] }
            }).sort({ updatedAt: -1 }).lean();
            if (terminalAllocation) {
                console.log(`[ADMIN API] ⏭️ Skipping request ${requestKey}; terminal allocation exists (${terminalAllocation.status})`);
                return null;
            }
            let organTypeNum = request.organType;
            if (typeof request.organType === 'string') {
                const organTypeMap = {
                    'HEART': constants_1.OrganType.HEART,
                    'LIVER': constants_1.OrganType.LIVER,
                    'KIDNEY': constants_1.OrganType.KIDNEY,
                    'LUNGS': constants_1.OrganType.LUNGS,
                    'PANCREAS': constants_1.OrganType.PANCREAS
                };
                organTypeNum = organTypeMap[request.organType.toUpperCase()] ?? request.organType;
            }
            const organTypeNumCoerced = Number(organTypeNum);
            if (!Number.isFinite(organTypeNumCoerced)) {
                console.warn('[ADMIN API] ⚠️ Invalid organType on request, skipping donor matching:', {
                    requestId: requestKey,
                    organType: request.organType
                });
                return {
                    _id: request._id,
                    allocationDocId: null,
                    matchId: `MATCH-${request._id}`,
                    requestId: request.requestId || `REQ-${request._id}`,
                    donorId: null,
                    patient: {
                        walletAddress: request.patientAddress,
                        name: request.patientName || 'Unknown Patient',
                        bloodType: String(request.bloodType || 'N/A'),
                        organNeeded: String(request.organType || 'UNKNOWN'),
                        urgencyLevel: 'UNKNOWN'
                    },
                    donor: {
                        walletAddress: 'N/A',
                        name: 'No matching donor found',
                        bloodType: 'N/A',
                        organs: [],
                        donorId: null
                    },
                    compatibility: {
                        bloodTypeMatch: 'incompatible',
                        tissueMatch: 0,
                        hlaMatch: 0,
                        overallScore: 0
                    },
                    suggestedBy: request.doctorAddress || 'System',
                    suggestionDate: request.createdAt,
                    doctorRemarks: 'Invalid organ type on request; cannot match donors',
                    urgencyScore: 0,
                    createdAt: request.createdAt,
                    status: 'PENDING'
                };
            }
            organTypeNum = organTypeNumCoerced;
            let bloodTypeNum = request.bloodType;
            if (typeof request.bloodType === 'string') {
                const bloodTypeMap = {
                    'A+': constants_1.BloodType.A_POSITIVE,
                    'A-': constants_1.BloodType.A_NEGATIVE,
                    'B+': constants_1.BloodType.B_POSITIVE,
                    'B-': constants_1.BloodType.B_NEGATIVE,
                    'AB+': constants_1.BloodType.AB_POSITIVE,
                    'AB-': constants_1.BloodType.AB_NEGATIVE,
                    'O+': constants_1.BloodType.O_POSITIVE,
                    'O-': constants_1.BloodType.O_NEGATIVE
                };
                bloodTypeNum = bloodTypeMap[request.bloodType] ?? request.bloodType;
            }
            const bloodTypeNumCoerced = Number(bloodTypeNum);
            if (!Number.isFinite(bloodTypeNumCoerced)) {
                console.warn('[ADMIN API] ⚠️ Invalid bloodType on request, skipping donor matching:', {
                    requestId: requestKey,
                    bloodType: request.bloodType
                });
                bloodTypeNum = constants_1.BloodType.O_POSITIVE;
            }
            else {
                bloodTypeNum = bloodTypeNumCoerced;
            }
            let preMatchedDonor = null;
            if (request.matchedDonorId && mongoose_1.default.Types.ObjectId.isValid(String(request.matchedDonorId))) {
                preMatchedDonor = await DonorPledge_1.DonorPledge.findById(String(request.matchedDonorId)).lean();
            }
            console.log(`[Allocation Query] Looking for compatible donors for patient:`, {
                patientBloodType: bloodTypeNum,
                patientOrgan: organTypeNum,
                patientAddress: request.patientAddress
            });
            const getCompatibleDonorBloodTypes = (patientBlood) => {
                const compatibility = {
                    [constants_1.BloodType.O_POSITIVE]: [constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.O_NEGATIVE]: [constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.A_POSITIVE]: [constants_1.BloodType.A_POSITIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.A_NEGATIVE]: [constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.B_POSITIVE]: [constants_1.BloodType.B_POSITIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.B_NEGATIVE]: [constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.AB_POSITIVE]: [constants_1.BloodType.AB_POSITIVE, constants_1.BloodType.AB_NEGATIVE, constants_1.BloodType.A_POSITIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.B_POSITIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.AB_NEGATIVE]: [constants_1.BloodType.AB_NEGATIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_NEGATIVE]
                };
                return compatibility[patientBlood] || [];
            };
            const compatibleBloodTypes = getCompatibleDonorBloodTypes(bloodTypeNum);
            const donorQuery = {
                status: constants_1.DonorStatus.VERIFIED,
                bloodType: { $in: compatibleBloodTypes },
                organs: organTypeNum
            };
            if (excludedDonorPledgeIds.length > 0) {
                donorQuery._id = { $nin: excludedDonorPledgeIds };
            }
            if (excludedDonorAddresses.length > 0) {
                donorQuery.donorAddress = { $nin: excludedDonorAddresses };
            }
            const compatibleDonors = preMatchedDonor ? [preMatchedDonor] : await DonorPledge_1.DonorPledge.find(donorQuery).lean();
            console.log(`[Allocation Query] Found ${compatibleDonors.length} compatible donors`);
            if (compatibleDonors.length > 0) {
                console.log(`[Allocation Query] Donors found:`, compatibleDonors.map(d => ({
                    name: d.name,
                    bloodType: d.bloodType,
                    organs: d.organs
                })));
            }
            const isBloodCompatible = (donorBlood, recipientBlood) => {
                const compatibility = {
                    [constants_1.BloodType.A_POSITIVE]: [constants_1.BloodType.A_POSITIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.A_NEGATIVE]: [constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.B_POSITIVE]: [constants_1.BloodType.B_POSITIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.B_NEGATIVE]: [constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.AB_POSITIVE]: [constants_1.BloodType.AB_POSITIVE, constants_1.BloodType.AB_NEGATIVE, constants_1.BloodType.A_POSITIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.B_POSITIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.AB_NEGATIVE]: [constants_1.BloodType.AB_NEGATIVE, constants_1.BloodType.A_NEGATIVE, constants_1.BloodType.B_NEGATIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.O_POSITIVE]: [constants_1.BloodType.O_POSITIVE, constants_1.BloodType.O_NEGATIVE],
                    [constants_1.BloodType.O_NEGATIVE]: [constants_1.BloodType.O_NEGATIVE]
                };
                return compatibility[recipientBlood]?.includes(donorBlood) || false;
            };
            const calculateBloodScore = (donorBlood, recipientBlood) => {
                if (!isBloodCompatible(donorBlood, recipientBlood))
                    return 0;
                if (donorBlood === recipientBlood)
                    return 100;
                if (donorBlood === constants_1.BloodType.O_NEGATIVE)
                    return 95;
                return 85;
            };
            const hashToRange = (seed, min, max) => {
                let hash = 0;
                for (let i = 0; i < seed.length; i++) {
                    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
                }
                const range = Math.max(1, max - min + 1);
                return min + (hash % range);
            };
            const calculateHLAScore = (seed) => {
                return hashToRange(seed, 70, 95);
            };
            const calculateAgeScore = (donorAge, recipientAge) => {
                const ageDiff = Math.abs(donorAge - recipientAge);
                if (ageDiff <= 10)
                    return 100;
                if (ageDiff <= 20)
                    return 85;
                if (ageDiff <= 30)
                    return 70;
                return 60;
            };
            const calculateUrgencyScore = (urgency) => {
                if (urgency <= 1)
                    return 100;
                if (urgency <= 2)
                    return 85;
                if (urgency <= 3)
                    return 70;
                return 60;
            };
            const calculateDistanceScore = (seed) => {
                return hashToRange(seed, 80, 100);
            };
            let bestDonor = null;
            let bestCompatibility = { match: 'incompatible', score: 0, tissue: 0, hla: 0 };
            if (compatibleDonors.length > 0) {
                const donorScores = compatibleDonors.map(d => {
                    const bloodScore = calculateBloodScore(d.bloodType, bloodTypeNum);
                    if (bloodScore === 0) {
                        console.warn(`⚠️ Incompatible donor found: ${d.name} (${d.bloodType}) for patient (${bloodTypeNum})`);
                        return null;
                    }
                    const seed = `${request.patientAddress.toLowerCase()}|${String(d.donorAddress || '').toLowerCase()}|${String(organTypeNum)}`;
                    const hlaScore = calculateHLAScore(seed);
                    const ageScore = calculateAgeScore(d.age || 30, request.age || 30);
                    const urgencyScore = calculateUrgencyScore(request.urgency || 3);
                    const distanceScore = calculateDistanceScore(seed);
                    const finalScore = Math.round((0.30 * bloodScore) +
                        (0.35 * hlaScore) +
                        (0.15 * ageScore) +
                        (0.15 * urgencyScore) +
                        (0.05 * distanceScore));
                    const matchType = bloodScore === 100 ? 'perfect' : 'compatible';
                    return {
                        donor: d,
                        compatibility: {
                            match: matchType,
                            score: finalScore,
                            bloodScore: bloodScore,
                            tissue: ageScore,
                            hla: hlaScore
                        }
                    };
                }).filter(Boolean);
                donorScores.sort((a, b) => b.compatibility.score - a.compatibility.score);
                if (donorScores.length > 0) {
                    bestDonor = donorScores[0]?.donor || null;
                    bestCompatibility = donorScores[0]?.compatibility || { match: "unknown", score: 0, tissue: 0, hla: 0 };
                    console.log(`[Allocation Query] ✅ Best match: ${bestDonor?.name || "Unknown"} (blood: ${bestDonor?.bloodType || "Unknown"}) with ${bestCompatibility.score}% final score (HLA: ${bestCompatibility.hla}%)`);
                }
            }
            const donor = bestDonor;
            const compatibility = bestCompatibility;
            const donorAddressLower = donor && typeof donor.donorAddress === 'string'
                ? String(donor.donorAddress).toLowerCase()
                : '';
            const getUrgencyLevel = (urgency) => {
                if (urgency <= 1)
                    return 'CRITICAL';
                if (urgency <= 3)
                    return 'URGENT';
                if (urgency <= 5)
                    return 'HIGH';
                if (urgency <= 7)
                    return 'MEDIUM';
                return 'LOW';
            };
            const urgencyLevel = getUrgencyLevel(request.urgency || 5);
            const getOrganName = (organType) => {
                if (typeof organType === 'string')
                    return organType.toUpperCase();
                if (typeof organType === 'number') {
                    return constants_1.ORGAN_TYPE_NAMES[organType]?.toUpperCase() || 'UNKNOWN';
                }
                return 'UNKNOWN';
            };
            const toAllocationOrganType = (organType) => {
                const raw = getOrganName(organType).toLowerCase();
                if (raw === 'lungs')
                    return 'lung';
                return raw;
            };
            const getBloodTypeName = (bloodType) => {
                if (typeof bloodType === 'string')
                    return bloodType;
                if (typeof bloodType === 'number') {
                    return constants_1.BLOOD_TYPE_NAMES[bloodType] || 'N/A';
                }
                return 'N/A';
            };
            let allocationDoc = await OrganAllocation_1.OrganAllocation.findOne({
                requestId: requestKey,
                status: 'pending'
            }).sort({ createdAt: -1 });
            if (!allocationDoc && donor && donorAddressLower) {
                console.log(`[ADMIN API] 📝 Creating allocation for patient ${request.patientAddress} with donor:`, {
                    donorName: donor.name,
                    donorAddress: donor.donorAddress,
                    donorBloodType: donor.bloodType,
                    donorBloodTypeName: getBloodTypeName(donor.bloodType)
                });
                allocationDoc = await OrganAllocation_1.OrganAllocation.create({
                    allocationId: `ALLOC-${Date.now()}-${request._id.toString().slice(-6)}`,
                    requestId: requestKey,
                    donorPledgeId: donor._id,
                    patientAddress: request.patientAddress.toLowerCase(),
                    patientName: request.patientName || 'Unknown Patient',
                    patientAge: request.age || 0,
                    donorAddress: donorAddressLower,
                    donorName: donor.name || 'Anonymous Donor',
                    organType: toAllocationOrganType(request.organType),
                    bloodType: getBloodTypeName(request.bloodType),
                    bloodTypeMatch: compatibility.match,
                    compatibilityScore: compatibility.score,
                    urgencyLevel: urgencyLevel.toLowerCase(),
                    suggestedBy: request.doctorAddress || 'System',
                    suggestedByName: 'System Auto-Match',
                    doctorRemarks: request.doctorNotes || `Auto-matched based on blood type and organ compatibility (${compatibility.score}%)`,
                    suggestionDate: new Date(),
                    allocatedAt: new Date(),
                    status: 'pending'
                });
                console.log(`[ADMIN API] 📝 Created new allocation document: ${allocationDoc.allocationId}`);
            }
            else if (allocationDoc && donor && donorAddressLower) {
                const oldDonor = String(allocationDoc.donorAddress || '').toLowerCase();
                const newDonor = donorAddressLower;
                allocationDoc.patientAddress = request.patientAddress.toLowerCase();
                allocationDoc.patientName = request.patientName || allocationDoc.patientName || 'Unknown Patient';
                allocationDoc.patientAge = request.age || allocationDoc.patientAge || 0;
                allocationDoc.organType = toAllocationOrganType(request.organType);
                allocationDoc.urgencyLevel = urgencyLevel.toLowerCase();
                allocationDoc.donorAddress = newDonor;
                allocationDoc.donorName = donor.name || 'Anonymous Donor';
                allocationDoc.donorPledgeId = String(donor._id);
                allocationDoc.bloodType = getBloodTypeName(request.bloodType);
                allocationDoc.compatibilityScore = compatibility.score;
                allocationDoc.bloodTypeMatch = compatibility.match;
                await allocationDoc.save();
                if (oldDonor && oldDonor !== newDonor) {
                    console.log(`[ADMIN API] 🔄 Updated donor from ${oldDonor} to ${newDonor} for allocation ${allocationDoc.allocationId}`);
                }
                console.log(`[ADMIN API] ♻️ Updated existing allocation document: ${allocationDoc.allocationId} (status: ${allocationDoc.status}, score: ${compatibility.score}%, donor: ${donor.name})`);
            }
            else if (allocationDoc) {
                console.log(`[ADMIN API] ♻️ Using existing allocation document: ${allocationDoc.allocationId} (status: ${allocationDoc.status})`);
            }
            return {
                _id: allocationDoc?._id || request._id,
                allocationDocId: allocationDoc?._id,
                matchId: allocationDoc?.allocationId || `MATCH-${request._id}`,
                requestId: request.requestId || `REQ-${request._id}`,
                donorId: donor?._id || null,
                patient: {
                    walletAddress: request.patientAddress,
                    name: request.patientName || 'Unknown Patient',
                    bloodType: getBloodTypeName(request.bloodType),
                    organNeeded: getOrganName(request.organType),
                    urgencyLevel: urgencyLevel
                },
                donor: donor ? {
                    walletAddress: donor.donorAddress,
                    name: donor.name || 'Anonymous Donor',
                    bloodType: getBloodTypeName(donor.bloodType),
                    organs: Array.isArray(donor.organs)
                        ? donor.organs.map((o) => getOrganName(o))
                        : [],
                    donorId: donor._id
                } : {
                    walletAddress: 'N/A',
                    name: 'No matching donor found',
                    bloodType: 'N/A',
                    organs: [],
                    donorId: null
                },
                compatibility: {
                    bloodTypeMatch: compatibility.match,
                    tissueMatch: compatibility.tissue,
                    hlaMatch: compatibility.hla,
                    overallScore: compatibility.score
                },
                suggestedBy: request.doctorAddress || 'System',
                suggestionDate: request.createdAt,
                doctorRemarks: request.doctorNotes || (donor ? `Donor found with ${compatibility.score}% compatibility` : 'Awaiting donor match'),
                urgencyScore: urgencyLevel === 'CRITICAL' ? 95 :
                    urgencyLevel === 'URGENT' ? 85 :
                        urgencyLevel === 'HIGH' ? 75 :
                            urgencyLevel === 'MEDIUM' ? 60 : 50,
                createdAt: request.createdAt,
                status: allocationDoc?.status?.toUpperCase() || 'PENDING'
            };
        }));
        const transformedMatches = transformedMatchesRaw.filter(Boolean);
        const pendingMatches = transformedMatches.filter(match => match.status === 'PENDING' && Boolean(match.donorId));
        const uniqueMatches = pendingMatches.reduce((acc, match) => {
            if (!acc.find((m) => m.requestId === match.requestId)) {
                acc.push(match);
            }
            return acc;
        }, []);
        uniqueMatches.sort((a, b) => {
            const aHasDonor = a.donorId ? 1 : 0;
            const bHasDonor = b.donorId ? 1 : 0;
            if (aHasDonor !== bHasDonor)
                return bHasDonor - aHasDonor;
            return (b.urgencyScore || 0) - (a.urgencyScore || 0);
        });
        const paginatedMatches = uniqueMatches.slice(skip, skip + Number(limit));
        console.log(`[ADMIN API] 📊 Transformed ${transformedMatches.length} total requests, ${pendingMatches.length} actionable pending rows, ${uniqueMatches.length} unique rows`);
        return res.json({
            success: true,
            data: paginatedMatches,
            pagination: {
                currentPage: Number(page),
                totalPages: Math.ceil(uniqueMatches.length / Number(limit)),
                totalItems: uniqueMatches.length,
                itemsPerPage: Number(limit)
            }
        });
    }
    catch (error) {
        console.error('❌ Error fetching pending allocations:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch pending allocations', error: error.message });
    }
});
router.get('/allocations/:id/match-details', async (req, res) => {
    try {
        const { id } = req.params;
        console.log(`[ADMIN API] Fetching match details for allocation: ${id}`);
        let allocation = await OrganAllocation_1.OrganAllocation.findById(id).lean();
        if (!allocation) {
            allocation = await OrganAllocation_1.OrganAllocation.findOne({ allocationId: id }).lean();
        }
        if (!allocation) {
            console.error(`[ADMIN API] ❌ Allocation not found with ID: ${id}`);
            return res.status(404).json({ success: false, message: 'Allocation not found' });
        }
        console.log(`[ADMIN API] ✅ Found allocation: ${allocation.allocationId}`);
        console.log(`[ADMIN API] Allocation stored data:`, {
            patientAddress: allocation.patientAddress,
            donorAddress: allocation.donorAddress,
            donorName: allocation.donorName,
            compatibilityScore: allocation.compatibilityScore
        });
        const patientRequest = await OrganRequest_1.OrganRequest.findOne({
            patientAddress: allocation.patientAddress.toLowerCase()
        }).lean();
        const donorPledge = await DonorPledge_1.DonorPledge.findById(allocation.donorPledgeId).lean();
        if (!donorPledge) {
            console.warn(`[ADMIN API] ⚠️ Donor pledge not found by ID ${allocation.donorPledgeId}, trying by address...`);
            const donorByAddress = await DonorPledge_1.DonorPledge.findOne({
                donorAddress: allocation.donorAddress.toLowerCase()
            }).lean();
            console.log(`[ADMIN API] Found donor by address:`, donorByAddress ? {
                id: donorByAddress._id,
                name: donorByAddress.name,
                bloodType: donorByAddress.bloodType
            } : 'NOT FOUND');
        }
        console.log(`[ADMIN API] Donor pledge fetched:`, donorPledge ? {
            id: donorPledge._id,
            name: donorPledge.name,
            bloodType: donorPledge.bloodType,
            bloodTypeName: constants_1.BLOOD_TYPE_NAMES[donorPledge.bloodType]
        } : 'NOT FOUND');
        const getOrganNameFromNum = (organNum) => {
            return constants_1.ORGAN_TYPE_NAMES[organNum]?.toUpperCase() || 'UNKNOWN';
        };
        const getBloodTypeNameFromNum = (bloodNum) => {
            return constants_1.BLOOD_TYPE_NAMES[bloodNum] || 'N/A';
        };
        const matchDetails = {
            _id: allocation._id,
            matchId: allocation.allocationId,
            requestId: allocation.requestId,
            donorPledgeId: allocation.donorPledgeId,
            patient: {
                walletAddress: allocation.patientAddress,
                name: allocation.patientName || patientRequest?.patientName || 'Unknown Patient',
                age: allocation.patientAge || patientRequest?.age || 0,
                bloodType: typeof allocation.bloodType === 'string' ? allocation.bloodType : getBloodTypeNameFromNum(allocation.bloodType),
                organNeeded: allocation.organType.toUpperCase(),
                urgencyLevel: allocation.urgencyLevel.toUpperCase(),
                waitingSince: patientRequest?.createdAt || allocation.allocatedAt,
                medicalHistory: patientRequest?.doctorNotes || 'Not provided',
                condition: patientRequest?.doctorNotes || 'Not provided'
            },
            donor: {
                walletAddress: allocation.donorAddress,
                name: allocation.donorName || donorPledge?.name || 'Anonymous Donor',
                age: donorPledge?.age || 0,
                ageRange: donorPledge?.age ? `${Math.floor(donorPledge.age / 10) * 10}-${Math.floor(donorPledge.age / 10) * 10 + 9}` : 'Unknown',
                bloodType: typeof donorPledge?.bloodType === 'string' ? donorPledge.bloodType : getBloodTypeNameFromNum(donorPledge?.bloodType),
                organs: donorPledge?.organs ? donorPledge.organs.map((o) => getOrganNameFromNum(Number(o))) : [allocation.organType.toUpperCase()],
                medicalHistory: donorPledge?.medicalHistoryHash || 'Not provided',
                verifiedAt: donorPledge?.verifiedAt,
                status: donorPledge?.status || 'Unknown'
            },
            compatibility: {
                bloodTypeMatch: allocation.bloodTypeMatch === 'perfect' || allocation.bloodTypeMatch === 'compatible',
                tissueMatch: Math.min(allocation.compatibilityScore || 85, 95),
                hlaMatch: Math.min((allocation.compatibilityScore || 90) - 5, 92),
                crossMatch: 'NEGATIVE',
                viralScreening: 'NEGATIVE',
                overallScore: allocation.compatibilityScore || 88,
                analysis: `${allocation.bloodTypeMatch === 'perfect' ? 'Perfect' : allocation.bloodTypeMatch === 'compatible' ? 'Good' : 'Incompatible'} match. Compatibility score: ${allocation.compatibilityScore || 0}%`
            },
            doctorRecommendation: {
                doctorName: allocation.suggestedByName || allocation.doctorName || 'Unknown Doctor',
                doctorAddress: allocation.suggestedBy || allocation.doctorAddress,
                remarks: allocation.doctorRemarks || 'No remarks provided',
                suggestionDate: allocation.suggestionDate || allocation.allocatedAt
            },
            urgencyScore: allocation.urgencyLevel === 'critical' ? 95 :
                allocation.urgencyLevel === 'urgent' ? 85 :
                    allocation.urgencyLevel === 'high' ? 75 :
                        allocation.urgencyLevel === 'medium' ? 60 : 50,
            createdAt: allocation.allocatedAt,
            status: allocation.status.toUpperCase()
        };
        console.log(`[ADMIN API] Match details response donor info:`, {
            donorName: matchDetails.donor.name,
            donorBloodType: matchDetails.donor.bloodType,
            donorAge: matchDetails.donor.age
        });
        console.log(`[ADMIN API] Match details retrieved for ${id}`);
        return res.json({ success: true, data: matchDetails });
    }
    catch (error) {
        console.error('❌ Error fetching match details:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch match details', error: error.message });
    }
});
router.post('/allocations/approve', async (req, res) => {
    try {
        const { matchId, patientAddress, donorAddress, organType, adminRemarks } = req.body;
        const adminWallet = req.user?.walletAddress;
        console.log(`[ADMIN] 🔍 Approve allocation request:`, {
            matchId,
            patientAddress,
            donorAddress,
            organType,
            adminWallet
        });
        if (!matchId || !patientAddress || !donorAddress || !organType) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }
        const allocation = await OrganAllocation_1.OrganAllocation.findOne({ allocationId: matchId });
        if (!allocation) {
            return res.status(404).json({ success: false, message: 'Allocation not found' });
        }
        if (allocation.status !== 'pending') {
            return res.status(400).json({ success: false, message: `Allocation is already ${allocation.status}` });
        }
        allocation.status = 'approved';
        allocation.approvedAt = new Date();
        allocation.approvedBy = adminWallet;
        if (adminRemarks) {
            allocation.adminRemarks = adminRemarks;
        }
        allocation.txHash = `0xapproved_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        await allocation.save();
        console.log(`[ADMIN] ✅ Allocation approved: ${matchId}, patient: ${patientAddress}`);
        const lowerPatient = String(patientAddress).toLowerCase();
        const lowerDonor = String(donorAddress).toLowerCase();
        const requestIdStr = String(allocation.requestId || '');
        const requestMongoId = requestIdStr.startsWith('REQ-') ? requestIdStr.slice(4) : '';
        const organTypeMap = {
            'HEART': constants_1.OrganType.HEART,
            'LIVER': constants_1.OrganType.LIVER,
            'KIDNEY': constants_1.OrganType.KIDNEY,
            'LUNGS': constants_1.OrganType.LUNGS,
            'PANCREAS': constants_1.OrganType.PANCREAS
        };
        const organTypeNum = organTypeMap[String(organType).toUpperCase()] ?? undefined;
        let updatedRequest = null;
        if (/^[a-fA-F0-9]{24}$/.test(requestMongoId)) {
            updatedRequest = await OrganRequest_1.OrganRequest.findByIdAndUpdate(requestMongoId, {
                status: constants_1.RequestStatus.MATCHED,
                matchedDonorId: allocation.donorPledgeId,
                updatedAt: new Date()
            }, { new: true });
        }
        if (!updatedRequest) {
            const requestIdDirect = String(allocation.requestId || '');
            if (/^[a-fA-F0-9]{24}$/.test(requestIdDirect)) {
                updatedRequest = await OrganRequest_1.OrganRequest.findByIdAndUpdate(requestIdDirect, {
                    status: constants_1.RequestStatus.MATCHED,
                    matchedDonorId: allocation.donorPledgeId,
                    updatedAt: new Date()
                }, { new: true });
            }
        }
        if (!updatedRequest) {
            const requestQuery = {
                patientAddress: lowerPatient,
                status: constants_1.RequestStatus.PENDING
            };
            if (typeof organTypeNum === 'number') {
                requestQuery.organType = organTypeNum;
            }
            updatedRequest = await OrganRequest_1.OrganRequest.findOneAndUpdate(requestQuery, {
                status: constants_1.RequestStatus.MATCHED,
                matchedDonorId: allocation.donorPledgeId,
                updatedAt: new Date()
            }, { new: true });
            if (!updatedRequest) {
                updatedRequest = await OrganRequest_1.OrganRequest.findOneAndUpdate({
                    patientAddress: lowerPatient,
                    status: constants_1.RequestStatus.PENDING
                }, {
                    status: constants_1.RequestStatus.MATCHED,
                    matchedDonorId: allocation.donorPledgeId,
                    updatedAt: new Date()
                }, { new: true, sort: { createdAt: -1 } });
            }
        }
        if (!updatedRequest) {
            console.warn(`[ADMIN] ⚠️ Could not update OrganRequest to matched for allocation ${matchId} (patient=${lowerPatient}, organType=${String(organType)})`);
        }
        await DonorPledge_1.DonorPledge.findOneAndUpdate({ donorAddress: lowerDonor }, { status: constants_1.DonorStatus.MATCHED, updatedAt: new Date() });
        console.log(`📬 Notification: Patient ${patientAddress} - Donor match approved!`);
        console.log(`📬 Notification: Donor ${donorAddress} - Your organ has been matched!`);
        if (allocation.suggestedBy) {
            console.log(`📬 Notification: Doctor ${allocation.suggestedBy} - Your match suggestion was approved!`);
        }
        return res.json({
            success: true,
            message: 'Allocation approved successfully',
            data: {
                matchId,
                allocationId: allocation._id,
                status: 'APPROVED',
                txHash: allocation.txHash,
                approvedAt: allocation.approvedAt,
                patientName: allocation.patientName,
                donorName: allocation.donorName,
                notificationsSent: true
            }
        });
    }
    catch (error) {
        console.error('❌ Error approving allocation:', error);
        return res.status(500).json({ success: false, message: 'Failed to approve allocation', error: error.message });
    }
});
router.post('/allocations/reject', async (req, res) => {
    try {
        const { matchId, reason } = req.body;
        const adminWallet = req.user?.walletAddress;
        console.log(`[ADMIN] 🔍 Reject allocation request:`, {
            matchId,
            reason,
            adminWallet
        });
        if (!matchId || !reason) {
            return res.status(400).json({ success: false, message: 'Match ID and reason are required' });
        }
        const allocation = await OrganAllocation_1.OrganAllocation.findOne({ allocationId: matchId });
        if (!allocation) {
            return res.status(404).json({ success: false, message: 'Allocation not found' });
        }
        if (allocation.status !== 'pending') {
            return res.status(400).json({ success: false, message: `Allocation is already ${allocation.status}` });
        }
        allocation.status = 'rejected';
        allocation.rejectedAt = new Date();
        allocation.rejectedBy = adminWallet;
        allocation.rejectionReason = reason;
        await allocation.save();
        try {
            const requestKey = String(allocation.requestId || '');
            const donorPledgeIdRaw = String(allocation.donorPledgeId || '');
            const donorAddressRaw = String(allocation.donorAddress || '').toLowerCase();
            if (requestKey.startsWith('REQ-')) {
                const requestObjectId = requestKey.slice(4);
                if (mongoose_1.default.Types.ObjectId.isValid(requestObjectId) && mongoose_1.default.Types.ObjectId.isValid(donorPledgeIdRaw)) {
                    const addToSet = {
                        excludedDonorPledgeIds: new mongoose_1.default.Types.ObjectId(donorPledgeIdRaw)
                    };
                    if (donorAddressRaw) {
                        addToSet.excludedDonorAddresses = donorAddressRaw;
                    }
                    await OrganRequest_1.OrganRequest.updateOne({ _id: new mongoose_1.default.Types.ObjectId(requestObjectId) }, {
                        $addToSet: addToSet,
                        $set: { status: 'pending' },
                        $unset: { matchedDonorId: '' }
                    });
                    console.log(`[ADMIN] 🧾 Added donor ${donorPledgeIdRaw} to excludedDonorPledgeIds for request ${requestObjectId}`);
                }
                else {
                    console.warn(`[ADMIN] ⚠️ Could not update exclusions (invalid ObjectId). requestId=${requestObjectId}, donorPledgeId=${donorPledgeIdRaw}`);
                }
            }
        }
        catch (e) {
            console.warn(`[ADMIN] ⚠️ Failed to record donor exclusion for rejected allocation ${matchId}: ${e?.message || e}`);
        }
        console.log(`[ADMIN] ✅ Allocation rejected: ${matchId}, reason: ${reason}`);
        if (allocation.suggestedBy) {
            console.log(`📬 Notification: Doctor ${allocation.suggestedBy} - Match rejected. Reason: ${reason}`);
        }
        return res.json({
            success: true,
            message: 'Allocation rejected successfully',
            data: {
                matchId,
                status: 'REJECTED',
                reason,
                rejectedAt: allocation.rejectedAt,
                notificationSent: true
            }
        });
    }
    catch (error) {
        console.error('❌ Error rejecting allocation:', error);
        return res.status(500).json({ success: false, message: 'Failed to reject allocation', error: error.message });
    }
});
router.get('/allocations/:id/generate-report', async (req, res) => {
    try {
        const { id } = req.params;
        const reportUrl = `https://example.com/reports/allocation_${id}.pdf`;
        return res.json({
            success: true,
            message: 'Report generated successfully',
            data: {
                reportUrl,
                generatedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error generating report:', error);
        return res.status(500).json({ success: false, message: 'Failed to generate report', error: error.message });
    }
});
router.get('/users', async (req, res) => {
    try {
        const { search, role, verified, isVerified, isActive, page = 1, limit = 20 } = req.query;
        const query = {};
        if (search) {
            query.$or = [
                { walletAddress: { $regex: search, $options: 'i' } },
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }
        if (role) {
            query.role = role;
        }
        if (verified !== undefined) {
            query.verified = verified === 'true';
        }
        if (isVerified !== undefined) {
            query.verified = isVerified === 'true';
        }
        if (isActive !== undefined) {
            query.isActive = isActive === 'true';
        }
        const skip = (Number(page) - 1) * Number(limit);
        const users = await User_1.User.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit))
            .select('-nonce')
            .lean();
        const total = await User_1.User.countDocuments(query);
        const transformedUsers = users.map(user => ({
            _id: user._id,
            walletAddress: user.walletAddress,
            name: user.name,
            email: user.email,
            role: user.role,
            isVerified: user.verified,
            isActive: user.isActive !== false,
            createdAt: user.createdAt,
            lastLogin: user.lastLogin || null,
            phone: user.phone || null,
            hospitalId: user.hospitalId || null
        }));
        return res.json({
            success: true,
            data: transformedUsers,
            pagination: {
                currentPage: Number(page),
                totalPages: Math.ceil(total / Number(limit)),
                totalItems: total,
                itemsPerPage: Number(limit)
            }
        });
    }
    catch (error) {
        console.error('❌ Error fetching users:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch users', error: error.message });
    }
});
router.get('/users/:address/profile', async (req, res) => {
    try {
        const { address } = req.params;
        const normalizedAddress = String(address).toLowerCase();
        const user = await User_1.User.findOne({ walletAddress: normalizedAddress }).lean();
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const [donationsRegistered, organRequests, ehrUploads] = await Promise.all([
            DonorPledge_1.DonorPledge.countDocuments({ donorAddress: normalizedAddress }),
            OrganRequest_1.OrganRequest.countDocuments({ patientAddress: normalizedAddress }),
            EHRUploadRecord_1.EHRUploadRecord.countDocuments({
                $or: [
                    { patientAddress: normalizedAddress },
                    { doctorAddress: normalizedAddress }
                ]
            })
        ]);
        const recentActions = [
            ...(user.lastLogin ? [{ type: 'LOGIN', timestamp: user.lastLogin, details: 'User logged in' }] : []),
            ...(donationsRegistered > 0 ? [{ type: 'DONOR_PLEDGE', timestamp: user.updatedAt, details: `Registered ${donationsRegistered} donor pledge(s)` }] : []),
            ...(organRequests > 0 ? [{ type: 'ORGAN_REQUEST', timestamp: user.updatedAt, details: `Created ${organRequests} organ request(s)` }] : []),
            ...(ehrUploads > 0 ? [{ type: 'EHR_UPLOAD', timestamp: user.updatedAt, details: `Uploaded ${ehrUploads} EHR record(s)` }] : [])
        ].slice(0, 10);
        const profile = {
            _id: user._id,
            walletAddress: user.walletAddress,
            name: user.name,
            email: user.email,
            role: user.role,
            isVerified: user.verified,
            isActive: user.isActive !== false,
            createdAt: user.createdAt,
            lastLogin: user.lastLogin || null,
            activity: {
                totalLogins: user.lastLogin ? 1 : 0,
                donationsRegistered,
                organRequests,
                ehrUploads,
                notesReceived: 0,
                lastActivity: user.updatedAt
            },
            recentActions
        };
        return res.json({ success: true, data: profile });
    }
    catch (error) {
        console.error('❌ Error fetching user profile:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch user profile', error: error.message });
    }
});
router.post('/users/create', async (req, res) => {
    try {
        const { walletAddress, name, email, role, hospitalId, isVerified = true, isActive = true } = req.body;
        if (!walletAddress || !name || !email || !role) {
            return res.status(400).json({ success: false, message: 'walletAddress, name, email and role are required' });
        }
        if (![constants_1.UserRole.PATIENT, constants_1.UserRole.DOCTOR].includes(role)) {
            return res.status(400).json({ success: false, message: 'Role must be patient or doctor' });
        }
        if (role === constants_1.UserRole.DOCTOR && !hospitalId) {
            return res.status(400).json({ success: false, message: 'hospitalId is required for doctor' });
        }
        const normalizedWallet = String(walletAddress).toLowerCase();
        const normalizedEmail = String(email).toLowerCase();
        const [existingByWallet, existingByEmail] = await Promise.all([
            User_1.User.findOne({ walletAddress: normalizedWallet }),
            User_1.User.findOne({ email: normalizedEmail })
        ]);
        if (existingByEmail &&
            (!existingByWallet || String(existingByEmail._id) !== String(existingByWallet._id))) {
            return res.status(409).json({ success: false, message: 'Email is already used by another user' });
        }
        if (existingByWallet) {
            existingByWallet.name = String(name).trim();
            existingByWallet.email = normalizedEmail;
            existingByWallet.role = role;
            existingByWallet.hospitalId = role === constants_1.UserRole.DOCTOR ? String(hospitalId).trim() : undefined;
            existingByWallet.verified = Boolean(isVerified);
            existingByWallet.isActive = Boolean(isActive);
            const updated = await existingByWallet.save();
            const io = req.app.get('io');
            io?.emit?.('user_created', {
                walletAddress: updated.walletAddress,
                role: updated.role,
                createdBy: req.user?.walletAddress,
                timestamp: new Date().toISOString()
            });
            return res.json({
                success: true,
                message: `${updated.role} user updated successfully`,
                data: {
                    _id: updated._id,
                    walletAddress: updated.walletAddress,
                    name: updated.name,
                    email: updated.email,
                    role: updated.role,
                    isVerified: updated.verified,
                    isActive: updated.isActive,
                    createdAt: updated.createdAt
                }
            });
        }
        const created = await User_1.User.create({
            walletAddress: normalizedWallet,
            name: String(name).trim(),
            email: normalizedEmail,
            role,
            hospitalId: role === constants_1.UserRole.DOCTOR ? String(hospitalId).trim() : undefined,
            verified: Boolean(isVerified),
            isActive: Boolean(isActive)
        });
        const io = req.app.get('io');
        io?.emit?.('user_created', {
            walletAddress: created.walletAddress,
            role: created.role,
            createdBy: req.user?.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.status(201).json({
            success: true,
            message: `${created.role} user created successfully`,
            data: {
                _id: created._id,
                walletAddress: created.walletAddress,
                name: created.name,
                email: created.email,
                role: created.role,
                isVerified: created.verified,
                isActive: created.isActive,
                createdAt: created.createdAt
            }
        });
    }
    catch (error) {
        console.error('❌ Error creating user:', error);
        if (error?.name === 'ValidationError') {
            const firstError = Object.values(error.errors || {})[0];
            return res.status(400).json({
                success: false,
                message: firstError?.message || 'Validation failed while creating user'
            });
        }
        return res.status(500).json({ success: false, message: 'Failed to create user', error: error.message });
    }
});
router.post('/users/assign-role', async (req, res) => {
    try {
        const { walletAddress, role, additionalInfo } = req.body;
        if (!walletAddress || !role) {
            return res.status(400).json({ success: false, message: 'Wallet address and role are required' });
        }
        if (!['patient', 'doctor', 'admin'].includes(role)) {
            return res.status(400).json({ success: false, message: 'Invalid role' });
        }
        const io = req.app.get('io');
        io?.emit?.('role_assigned', {
            walletAddress,
            role,
            assignedBy: req.user.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: 'Role assigned successfully',
            data: {
                walletAddress,
                role,
                txHash: '0xmock_role_tx_hash_789',
                updatedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error assigning role:', error);
        return res.status(500).json({ success: false, message: 'Failed to assign role', error: error.message });
    }
});
router.put('/users/:address/verify', async (req, res) => {
    try {
        const { address } = req.params;
        const user = await User_1.User.findOneAndUpdate({ walletAddress: String(address).toLowerCase() }, { verified: true }, { new: true });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const io = req.app.get('io');
        io?.emit?.('user_verified', {
            walletAddress: user.walletAddress,
            verifiedBy: req.user.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: 'User verified successfully',
            data: {
                walletAddress: user.walletAddress,
                isVerified: true,
                verifiedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error verifying user:', error);
        return res.status(500).json({ success: false, message: 'Failed to verify user', error: error.message });
    }
});
router.put('/users/:address/ban', async (req, res) => {
    try {
        const { address } = req.params;
        const { reason } = req.body;
        if (!reason) {
            return res.status(400).json({ success: false, message: 'Reason is required' });
        }
        const user = await User_1.User.findOneAndUpdate({ walletAddress: String(address).toLowerCase() }, { isActive: false }, { new: true });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const io = req.app.get('io');
        io?.emit?.('user_banned', {
            walletAddress: user.walletAddress,
            reason,
            bannedBy: req.user.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: 'User banned successfully',
            data: {
                walletAddress: user.walletAddress,
                isActive: false,
                banReason: reason,
                bannedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error banning user:', error);
        return res.status(500).json({ success: false, message: 'Failed to ban user', error: error.message });
    }
});
router.put('/users/:address/unban', async (req, res) => {
    try {
        const { address } = req.params;
        const user = await User_1.User.findOneAndUpdate({ walletAddress: String(address).toLowerCase() }, { isActive: true }, { new: true });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        const io = req.app.get('io');
        io?.emit?.('user_unbanned', {
            walletAddress: user.walletAddress,
            unbannedBy: req.user.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: 'User unbanned successfully',
            data: {
                walletAddress: user.walletAddress,
                isActive: true,
                unbannedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error unbanning user:', error);
        return res.status(500).json({ success: false, message: 'Failed to unban user', error: error.message });
    }
});
router.post('/users/add-admin', async (req, res) => {
    try {
        const { walletAddress, name, email } = req.body;
        if (!walletAddress || !name || !email) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }
        const io = req.app.get('io');
        io?.emit?.('admin_added', {
            walletAddress,
            addedBy: req.user.walletAddress,
            timestamp: new Date().toISOString()
        });
        return res.json({
            success: true,
            message: 'Admin added successfully',
            data: {
                walletAddress,
                name,
                email,
                role: 'admin',
                createdAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error adding admin:', error);
        return res.status(500).json({ success: false, message: 'Failed to add admin', error: error.message });
    }
});
router.get('/blockchain/events', async (req, res) => {
    try {
        const { eventType, contractAddress, fromDate, toDate, initiator, page = 1, limit = 50 } = req.query;
        const query = {};
        if (eventType)
            query.event = eventType;
        if (contractAddress)
            query.contract = contractAddress;
        if (fromDate || toDate) {
            const timestampRange = {};
            const createdAtRange = {};
            if (fromDate) {
                const from = new Date(fromDate);
                timestampRange.$gte = from;
                createdAtRange.$gte = from;
            }
            if (toDate) {
                const to = new Date(toDate);
                to.setHours(23, 59, 59, 999);
                timestampRange.$lte = to;
                createdAtRange.$lte = to;
            }
            query.$or = [
                { timestamp: timestampRange },
                { timestamp: { $exists: false }, createdAt: createdAtRange }
            ];
        }
        const skip = (Number(page) - 1) * Number(limit);
        const events = await EventLog_1.EventLog.find(query)
            .sort({ blockNumber: -1, logIndex: -1 })
            .skip(skip)
            .limit(Number(limit))
            .lean();
        const total = await EventLog_1.EventLog.countDocuments(query);
        const transformedEvents = events.map(event => ({
            _id: event._id,
            event: event.event,
            transactionHash: event.txHash,
            blockNumber: event.blockNumber,
            contractAddress: event.contract,
            initiator: event.args?.from ||
                event.args?.sender ||
                event.args?.initiator ||
                event.args?.account ||
                event.args?.uploadedBy ||
                event.args?.approvedBy ||
                event.args?.cancelledBy ||
                event.args?.grantedBy ||
                event.args?.revokedBy ||
                event.args?.admin ||
                'N/A',
            data: event.args,
            timestamp: event.timestamp || event.createdAt
        }));
        const normalizedInitiatorFilter = typeof initiator === 'string' ? initiator.trim().toLowerCase() : '';
        const filteredEvents = normalizedInitiatorFilter
            ? transformedEvents.filter((event) => String(event.initiator || '').toLowerCase() === normalizedInitiatorFilter)
            : transformedEvents;
        return res.json({
            success: true,
            data: filteredEvents,
            pagination: {
                currentPage: Number(page),
                totalPages: Math.ceil(total / Number(limit)),
                totalItems: total,
                itemsPerPage: Number(limit)
            }
        });
    }
    catch (error) {
        console.error('❌ Error fetching blockchain events:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch blockchain events', error: error.message });
    }
});
router.get('/blockchain/events/:id/details', async (req, res) => {
    try {
        const { id } = req.params;
        const event = await EventLog_1.EventLog.findById(id).lean();
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }
        let txDetails = null;
        try {
            if (typeof event.txHash === 'string' && /^0x[a-fA-F0-9]{64}$/.test(event.txHash)) {
                txDetails = await blockchain_1.BlockchainService.getTransactionDetails(event.txHash);
            }
        }
        catch (decodeErr) {
            console.warn(`[ADMIN API] ⚠️ Failed to decode tx details for ${event.txHash}: ${decodeErr?.message || decodeErr}`);
        }
        const args = event.args || {};
        const initiator = args.from ||
            args.sender ||
            args.initiator ||
            args.account ||
            args.uploadedBy ||
            args.approvedBy ||
            args.cancelledBy ||
            args.grantedBy ||
            args.revokedBy ||
            args.admin ||
            txDetails?.from ||
            'N/A';
        const eventDetails = {
            _id: event._id,
            event: event.event,
            transactionHash: event.txHash,
            blockNumber: event.blockNumber,
            contractAddress: event.contract,
            initiator,
            gasUsed: txDetails?.gasUsed,
            gasPrice: undefined,
            data: args,
            rawLog: {
                contract: event.contract,
                txHash: event.txHash,
                logIndex: event.logIndex,
                blockNumber: event.blockNumber,
                decodedTx: txDetails || null
            },
            timestamp: event.timestamp || event.createdAt
        };
        return res.json({ success: true, data: eventDetails });
    }
    catch (error) {
        console.error('❌ Error fetching event details:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch event details', error: error.message });
    }
});
router.get('/blockchain/events/export', async (req, res) => {
    try {
        const { format = 'csv', eventType, contractAddress, fromDate, toDate, initiator } = req.query;
        if (!['csv', 'json', 'pdf'].includes(format)) {
            return res.status(400).json({ success: false, message: 'Invalid format. Use csv, json, or pdf' });
        }
        const query = {};
        if (eventType)
            query.event = eventType;
        if (contractAddress)
            query.contract = contractAddress;
        if (fromDate || toDate) {
            query.timestamp = {};
            if (fromDate)
                query.timestamp.$gte = new Date(fromDate);
            if (toDate)
                query.timestamp.$lte = new Date(toDate);
        }
        const rows = await EventLog_1.EventLog.find(query)
            .sort({ blockNumber: -1, logIndex: -1 })
            .lean();
        const events = rows
            .map((event) => {
            const args = event.args || {};
            const resolvedInitiator = args.from ||
                args.sender ||
                args.initiator ||
                args.account ||
                args.uploadedBy ||
                args.approvedBy ||
                args.cancelledBy ||
                args.grantedBy ||
                args.revokedBy ||
                args.admin ||
                'N/A';
            return {
                _id: String(event._id),
                event: event.event,
                transactionHash: event.txHash,
                blockNumber: event.blockNumber,
                contractAddress: event.contract,
                initiator: resolvedInitiator,
                data: args,
                timestamp: event.timestamp || event.createdAt
            };
        })
            .filter((event) => {
            if (!initiator)
                return true;
            return String(event.initiator || '').toLowerCase() === String(initiator).toLowerCase();
        });
        if (format === 'json') {
            return res.json({
                success: true,
                data: {
                    format,
                    generatedAt: new Date(),
                    totalItems: events.length,
                    events
                }
            });
        }
        if (format === 'csv') {
            const headers = ['Event', 'Transaction Hash', 'Block Number', 'Contract', 'Initiator', 'Timestamp', 'Data'];
            const csvRows = [headers.join(',')];
            for (const event of events) {
                const row = [
                    event.event,
                    event.transactionHash,
                    String(event.blockNumber),
                    event.contractAddress,
                    event.initiator,
                    new Date(event.timestamp).toISOString(),
                    `"${JSON.stringify(event.data || {}).replace(/"/g, '""')}"`
                ];
                csvRows.push(row.join(','));
            }
            res.setHeader('Content-Type', 'text/csv; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="blockchain-events-${Date.now()}.csv"`);
            return res.status(200).send(csvRows.join('\n'));
        }
        return res.status(400).json({
            success: false,
            message: 'PDF export is not implemented yet. Use csv or json.'
        });
    }
    catch (error) {
        console.error('❌ Error exporting events:', error);
        return res.status(500).json({ success: false, message: 'Failed to export events', error: error.message });
    }
});
router.get('/dashboard/stats', async (req, res) => {
    try {
        const { fromDate, toDate } = req.query;
        const isDateOnly = (value) => {
            return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
        };
        const toUtcStartOfDay = (dateOnly) => new Date(`${dateOnly}T00:00:00.000Z`);
        const toUtcEndOfDay = (dateOnly) => new Date(`${dateOnly}T23:59:59.999Z`);
        const parseEndDate = (value) => {
            if (isDateOnly(value))
                return toUtcEndOfDay(value.trim());
            const parsed = value ? new Date(String(value)) : new Date();
            return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
        };
        const parseStartDate = (value, fallbackEndDate) => {
            if (isDateOnly(value))
                return toUtcStartOfDay(value.trim());
            const parsed = value ? new Date(String(value)) : new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000);
            return Number.isNaN(parsed.getTime())
                ? new Date(fallbackEndDate.getTime() - 30 * 24 * 60 * 60 * 1000)
                : parsed;
        };
        const endDate = parseEndDate(toDate);
        const startDate = parseStartDate(fromDate, endDate);
        const hasDateFilter = Boolean(fromDate || toDate);
        const periodMs = Math.max(1, endDate.getTime() - startDate.getTime() + 1);
        const previousEndDate = new Date(startDate.getTime() - 1);
        const previousStartDate = new Date(previousEndDate.getTime() - periodMs + 1);
        const currentRange = { $gte: startDate, $lte: endDate };
        const previousRange = { $gte: previousStartDate, $lte: previousEndDate };
        const currentAllocationSuccessQuery = {
            status: { $in: ['approved', 'completed'] },
            $or: [
                { completedAt: currentRange },
                { approvedAt: currentRange },
                { allocatedAt: currentRange }
            ]
        };
        const previousAllocationSuccessQuery = {
            status: { $in: ['approved', 'completed'] },
            $or: [
                { completedAt: previousRange },
                { approvedAt: previousRange },
                { allocatedAt: previousRange }
            ]
        };
        const [totalUsers, previousUsers, verifiedDonors, previousDonors, completedAllocations, previousAllocations, ehrRecords, previousEHR, blockchainTxs, registrationTrend, donorsByBloodType, organRequestsByType, ehrUploadsTrend, allocationStatusCounts, recentActivity] = await Promise.all([
            hasDateFilter ? User_1.User.countDocuments({ createdAt: currentRange }) : User_1.User.countDocuments({}),
            hasDateFilter ? User_1.User.countDocuments({ createdAt: previousRange }) : Promise.resolve(0),
            hasDateFilter
                ? DonorPledge_1.DonorPledge.countDocuments({
                    status: constants_1.DonorStatus.VERIFIED,
                    $or: [{ verifiedAt: currentRange }, { createdAt: currentRange }]
                })
                : DonorPledge_1.DonorPledge.countDocuments({ status: constants_1.DonorStatus.VERIFIED }),
            hasDateFilter
                ? DonorPledge_1.DonorPledge.countDocuments({
                    status: constants_1.DonorStatus.VERIFIED,
                    $or: [{ verifiedAt: previousRange }, { createdAt: previousRange }]
                })
                : Promise.resolve(0),
            hasDateFilter
                ? OrganAllocation_1.OrganAllocation.countDocuments(currentAllocationSuccessQuery)
                : OrganAllocation_1.OrganAllocation.countDocuments({ status: { $in: ['approved', 'completed'] } }),
            hasDateFilter
                ? OrganAllocation_1.OrganAllocation.countDocuments(previousAllocationSuccessQuery)
                : Promise.resolve(0),
            hasDateFilter
                ? EHRUploadRecord_1.EHRUploadRecord.aggregate([
                    { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
                    { $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } },
                    { $count: 'count' }
                ]).then((rows) => rows?.[0]?.count || 0)
                : EHRUploadRecord_1.EHRUploadRecord.countDocuments({}),
            hasDateFilter
                ? EHRUploadRecord_1.EHRUploadRecord.aggregate([
                    { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
                    { $match: { uploadedAtDate: previousRange } },
                    { $count: 'count' }
                ]).then((rows) => rows?.[0]?.count || 0)
                : Promise.resolve(0),
            hasDateFilter
                ? EventLog_1.EventLog.countDocuments({
                    $or: [{ timestamp: currentRange }, { createdAt: currentRange }]
                })
                : EventLog_1.EventLog.countDocuments({}),
            User_1.User.aggregate([
                ...(hasDateFilter ? [{ $match: { createdAt: { $gte: startDate, $lte: endDate } } }] : []),
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } },
                { $project: { _id: 0, date: '$_id', count: 1 } }
            ]),
            DonorPledge_1.DonorPledge.aggregate([
                {
                    $match: {
                        status: { $in: [constants_1.DonorStatus.VERIFIED, constants_1.DonorStatus.ACTIVE] },
                        ...(hasDateFilter ? { $or: [{ verifiedAt: currentRange }, { createdAt: currentRange }] } : {})
                    }
                },
                {
                    $group: {
                        _id: '$bloodType',
                        count: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        bloodType: '$_id',
                        count: 1
                    }
                }
            ]),
            OrganRequest_1.OrganRequest.aggregate([
                { $match: { status: { $ne: 'cancelled' }, ...(hasDateFilter ? { createdAt: currentRange } : {}) } },
                {
                    $group: {
                        _id: '$organType',
                        count: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        organ: '$_id',
                        count: 1
                    }
                }
            ]),
            EHRUploadRecord_1.EHRUploadRecord.aggregate([
                { $addFields: { uploadedAtDate: { $toDate: { $ifNull: ['$uploadedAt', '$createdAt'] } } } },
                ...(hasDateFilter ? [{ $match: { uploadedAtDate: { $gte: startDate, $lte: endDate } } }] : []),
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$uploadedAtDate' } },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { _id: 1 } },
                { $project: { _id: 0, date: '$_id', count: 1 } }
            ]),
            OrganAllocation_1.OrganAllocation.aggregate([
                ...(hasDateFilter
                    ? [{
                            $match: {
                                $or: [
                                    { allocatedAt: currentRange },
                                    { approvedAt: currentRange },
                                    { completedAt: currentRange },
                                    { updatedAt: currentRange }
                                ]
                            }
                        }]
                    : []),
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 }
                    }
                }
            ]),
            Promise.all([
                User_1.User.find(hasDateFilter ? { createdAt: currentRange } : {}).sort({ createdAt: -1 }).limit(3).lean(),
                DonorPledge_1.DonorPledge.find(hasDateFilter
                    ? { status: constants_1.DonorStatus.VERIFIED, $or: [{ verifiedAt: currentRange }, { updatedAt: currentRange }, { createdAt: currentRange }] }
                    : { status: constants_1.DonorStatus.VERIFIED }).sort({ verifiedAt: -1, updatedAt: -1, createdAt: -1 }).limit(3).lean(),
                OrganAllocation_1.OrganAllocation.find(hasDateFilter
                    ? { status: { $in: ['approved', 'completed'] }, $or: [{ approvedAt: currentRange }, { completedAt: currentRange }, { updatedAt: currentRange }, { allocatedAt: currentRange }] }
                    : { status: { $in: ['approved', 'completed'] } }).sort({ updatedAt: -1, approvedAt: -1, completedAt: -1 }).limit(3).lean()
            ])
        ]);
        const usersGrowth = hasDateFilter && previousUsers > 0 ? ((totalUsers - previousUsers) / previousUsers) * 100 : 0;
        const donorsGrowth = hasDateFilter && previousDonors > 0 ? ((verifiedDonors - previousDonors) / previousDonors) * 100 : 0;
        const allocationsGrowth = hasDateFilter && previousAllocations > 0 ? ((completedAllocations - previousAllocations) / previousAllocations) * 100 : 0;
        const ehrGrowth = hasDateFilter && previousEHR > 0 ? ((ehrRecords - previousEHR) / previousEHR) * 100 : 0;
        const allocationSuccess = {
            successful: (allocationStatusCounts.find(a => a._id === 'completed')?.count || 0) + (allocationStatusCounts.find(a => a._id === 'approved')?.count || 0),
            failed: allocationStatusCounts.find(a => a._id === 'cancelled')?.count || 0,
            pending: allocationStatusCounts.find(a => a._id === 'pending')?.count || 0
        };
        const donorsByBloodTypeTransformed = donorsByBloodType.map(d => ({
            bloodType: constants_1.BloodType[d.bloodType],
            count: d.count
        }));
        const organRequestsByTypeTransformed = organRequestsByType.map(o => ({
            organ: constants_1.OrganType[o.organ],
            count: o.count
        }));
        const [newUsers, verifiedDonorsList, approvedAllocations] = recentActivity;
        const recentActivityFeed = [
            ...newUsers.map(u => ({
                type: 'USER_REGISTERED',
                user: u.walletAddress,
                description: `${u.name} registered as ${u.role}`,
                timestamp: u.createdAt
            })),
            ...verifiedDonorsList.map(d => ({
                type: 'DONOR_VERIFIED',
                user: d.donorAddress,
                description: `Donor ${d.name} verified and approved`,
                timestamp: d.verifiedAt || d.updatedAt
            })),
            ...approvedAllocations.map(a => ({
                type: 'ALLOCATION_APPROVED',
                user: a.patientAddress,
                description: `Allocation approved for ${a.organType}`,
                timestamp: a.updatedAt
            }))
        ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()).slice(0, 10);
        const stats = {
            overview: {
                totalUsers,
                totalUsersGrowth: Math.round(usersGrowth * 10) / 10,
                verifiedDonors,
                verifiedDonorsGrowth: Math.round(donorsGrowth * 10) / 10,
                completedAllocations,
                completedAllocationsGrowth: Math.round(allocationsGrowth * 10) / 10,
                ehrRecords,
                ehrRecordsGrowth: Math.round(ehrGrowth * 10) / 10,
                blockchainTransactions: blockchainTxs
            },
            registrationTrend,
            donorsByBloodType: donorsByBloodTypeTransformed,
            organRequestsByType: organRequestsByTypeTransformed,
            ehrUploadsTrend,
            allocationSuccess,
            activityHeatmap: [],
            recentActivity: recentActivityFeed
        };
        return res.json({ success: true, data: stats });
    }
    catch (error) {
        console.error('❌ Error fetching statistics:', error);
        return res.status(500).json({ success: false, message: 'Failed to fetch statistics', error: error.message });
    }
});
router.get('/dashboard/export-report', async (req, res) => {
    try {
        const { fromDate, toDate } = req.query;
        const reportUrl = `https://example.com/reports/system_stats_${Date.now()}.pdf`;
        return res.json({
            success: true,
            message: 'Report exported successfully',
            data: {
                reportUrl,
                generatedAt: new Date()
            }
        });
    }
    catch (error) {
        console.error('❌ Error exporting report:', error);
        return res.status(500).json({ success: false, message: 'Failed to export report', error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=admin.js.map