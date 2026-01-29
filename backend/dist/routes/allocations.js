"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const OrganAllocation_1 = require("../models/OrganAllocation");
const User_1 = require("../models/User");
const logger_1 = require("../utils/logger");
const websocket_1 = require("../services/websocket");
const email_1 = require("../services/email");
const router = express_1.default.Router();
router.get('/history', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR, constants_1.UserRole.ADMIN]), async (req, res) => {
    try {
        const { patientAddress, donorAddress, organType, status, urgencyLevel, fromDate, toDate, page = '1', limit = '10', sortBy = 'allocatedAt', sortOrder = 'desc' } = req.query;
        const query = {};
        if (patientAddress) {
            query.patientAddress = patientAddress.toLowerCase();
        }
        if (donorAddress) {
            query.donorAddress = donorAddress.toLowerCase();
        }
        if (organType) {
            query.organType = organType;
        }
        if (status) {
            query.status = status;
        }
        if (urgencyLevel) {
            query.urgencyLevel = urgencyLevel;
        }
        if (fromDate || toDate) {
            query.allocatedAt = {};
            if (fromDate) {
                query.allocatedAt.$gte = new Date(fromDate);
            }
            if (toDate) {
                query.allocatedAt.$lte = new Date(toDate);
            }
        }
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        const sort = {};
        sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
        const [allocations, total] = await Promise.all([
            OrganAllocation_1.OrganAllocation.find(query)
                .sort(sort)
                .skip(skip)
                .limit(limitNum)
                .lean(),
            OrganAllocation_1.OrganAllocation.countDocuments(query)
        ]);
        res.json({
            success: true,
            data: {
                allocations,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum)
                }
            }
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching allocation history:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch allocation history',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/:allocationId', auth_1.authenticateToken, async (req, res) => {
    try {
        const { allocationId } = req.params;
        const userAddress = req.user?.walletAddress?.toLowerCase();
        const userRole = req.user?.role;
        const allocation = await OrganAllocation_1.OrganAllocation.findOne({ allocationId }).lean();
        if (!allocation) {
            res.status(404).json({
                success: false,
                message: 'Allocation not found'
            });
            return;
        }
        const isRelated = userRole === constants_1.UserRole.ADMIN ||
            userRole === constants_1.UserRole.DOCTOR ||
            allocation.patientAddress === userAddress ||
            allocation.donorAddress === userAddress;
        if (!isRelated) {
            res.status(403).json({
                success: false,
                message: 'Not authorized to view this allocation'
            });
            return;
        }
        res.json({
            success: true,
            data: allocation
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching allocation:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch allocation',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.post('/', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.ADMIN]), async (req, res) => {
    try {
        const { patientAddress, donorAddress, organType, bloodType, hospitalId, urgencyLevel, compatibilityScore, scheduledSurgeryDate, notes, txHash } = req.body;
        if (!patientAddress || !donorAddress || !organType) {
            res.status(400).json({
                success: false,
                message: 'Patient address, donor address, and organ type are required'
            });
            return;
        }
        const [patient, donor] = await Promise.all([
            User_1.User.findOne({ walletAddress: patientAddress.toLowerCase() }),
            User_1.User.findOne({ walletAddress: donorAddress.toLowerCase() })
        ]);
        if (!patient || !donor) {
            res.status(404).json({
                success: false,
                message: 'Patient or donor not found'
            });
            return;
        }
        const allocationId = `ALLOC-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const allocation = await OrganAllocation_1.OrganAllocation.create({
            allocationId,
            patientAddress: patientAddress.toLowerCase(),
            patientName: patient.name,
            donorAddress: donorAddress.toLowerCase(),
            donorName: donor.name,
            organType,
            bloodType,
            hospitalId,
            hospitalName: req.user?.hospitalId,
            urgencyLevel: urgencyLevel || 'medium',
            compatibilityScore: compatibilityScore || 0,
            status: 'pending',
            scheduledSurgeryDate: scheduledSurgeryDate ? new Date(scheduledSurgeryDate) : undefined,
            doctorAddress: req.user?.walletAddress?.toLowerCase(),
            doctorName: req.user?.name,
            notes,
            txHash
        });
        logger_1.logger.info(`Organ allocation created: ${allocationId}`);
        websocket_1.websocketService.notifyOrganAllocation(patientAddress.toLowerCase(), donorAddress.toLowerCase(), organType, allocationId);
        if (patient.email) {
            try {
                await email_1.emailService.sendOrganAllocationEmail(patient.email, patient.name || 'Patient', organType, req.user?.hospitalId || 'Hospital');
                logger_1.logger.info(`Organ allocation email sent to patient ${patient.email}`);
            }
            catch (emailError) {
                logger_1.logger.warn(`Failed to send allocation email: ${emailError}`);
            }
        }
        res.status(201).json({
            success: true,
            message: 'Organ allocation created successfully',
            data: allocation
        });
    }
    catch (error) {
        logger_1.logger.error('Error creating allocation:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create allocation',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.put('/:allocationId/status', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR, constants_1.UserRole.ADMIN]), async (req, res) => {
    try {
        const { allocationId } = req.params;
        const { status, notes, cancellationReason } = req.body;
        if (!status) {
            res.status(400).json({
                success: false,
                message: 'Status is required'
            });
            return;
        }
        const updateData = {
            status,
            updatedAt: new Date()
        };
        if (notes) {
            updateData.notes = notes;
        }
        if (status === 'cancelled' || status === 'rejected') {
            updateData.cancelledAt = new Date();
            if (cancellationReason) {
                updateData.cancellationReason = cancellationReason;
            }
        }
        if (status === 'completed') {
            updateData.completedAt = new Date();
        }
        const allocation = await OrganAllocation_1.OrganAllocation.findOneAndUpdate({ allocationId }, updateData, { new: true });
        if (!allocation) {
            res.status(404).json({
                success: false,
                message: 'Allocation not found'
            });
            return;
        }
        logger_1.logger.info(`Allocation ${allocationId} status updated to ${status}`);
        res.json({
            success: true,
            message: 'Allocation status updated successfully',
            data: allocation
        });
    }
    catch (error) {
        logger_1.logger.error('Error updating allocation status:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update allocation status',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/stats/summary', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR, constants_1.UserRole.ADMIN]), async (req, res) => {
    try {
        const stats = await OrganAllocation_1.OrganAllocation.aggregate([
            {
                $facet: {
                    byStatus: [
                        { $group: { _id: '$status', count: { $sum: 1 } } }
                    ],
                    byOrganType: [
                        { $group: { _id: '$organType', count: { $sum: 1 } } }
                    ],
                    byUrgency: [
                        { $group: { _id: '$urgencyLevel', count: { $sum: 1 } } }
                    ],
                    overall: [
                        {
                            $group: {
                                _id: null,
                                total: { $sum: 1 },
                                avgCompatibility: { $avg: '$compatibilityScore' },
                                completed: {
                                    $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
                                },
                                pending: {
                                    $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
                                }
                            }
                        }
                    ]
                }
            }
        ]);
        res.json({
            success: true,
            data: stats[0]
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching allocation stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch allocation statistics',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
exports.default = router;
//# sourceMappingURL=allocations.js.map