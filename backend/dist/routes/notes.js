"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const auth_1 = require("../middleware/auth");
const constants_1 = require("../config/constants");
const DoctorNote_1 = require("../models/DoctorNote");
const User_1 = require("../models/User");
const logger_1 = require("../utils/logger");
const router = express_1.default.Router();
router.get('/', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const { patientAddress, category, priority, searchQuery, tags, fromDate, toDate, page = '1', limit = '20', sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
        const query = { doctorAddress };
        if (patientAddress) {
            query.patientAddress = patientAddress.toLowerCase();
        }
        if (category) {
            query.category = category;
        }
        if (priority) {
            query.priority = priority;
        }
        if (tags) {
            const tagArray = tags.split(',');
            query.tags = { $in: tagArray };
        }
        if (searchQuery) {
            query.$or = [
                { title: { $regex: searchQuery, $options: 'i' } },
                { content: { $regex: searchQuery, $options: 'i' } }
            ];
        }
        if (fromDate || toDate) {
            query.createdAt = {};
            if (fromDate) {
                query.createdAt.$gte = new Date(fromDate);
            }
            if (toDate) {
                query.createdAt.$lte = new Date(toDate);
            }
        }
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;
        const sort = {};
        sort[sortBy] = sortOrder === 'asc' ? 1 : -1;
        const [notes, total] = await Promise.all([
            DoctorNote_1.DoctorNote.find(query)
                .sort(sort)
                .skip(skip)
                .limit(limitNum)
                .lean(),
            DoctorNote_1.DoctorNote.countDocuments(query)
        ]);
        res.json({
            success: true,
            data: {
                notes,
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
        logger_1.logger.error('Error fetching notes:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notes',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/patient/:patientAddress', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const { patientAddress } = req.params;
        if (!patientAddress) {
            res.status(400).json({
                success: false,
                message: 'Patient address is required'
            });
            return;
        }
        const notes = await DoctorNote_1.DoctorNote.find({
            doctorAddress,
            patientAddress: patientAddress.toLowerCase()
        })
            .sort({ createdAt: -1 })
            .lean();
        res.json({
            success: true,
            data: notes
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching patient notes:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch patient notes',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/:noteId', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const { noteId } = req.params;
        const note = await DoctorNote_1.DoctorNote.findOne({
            noteId,
            doctorAddress
        }).lean();
        if (!note) {
            res.status(404).json({
                success: false,
                message: 'Note not found'
            });
            return;
        }
        res.json({
            success: true,
            data: note
        });
    }
    catch (error) {
        logger_1.logger.error('Error fetching note:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch note',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.post('/', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const doctorName = req.user?.name;
        const { patientAddress, title, content, category, priority, isPrivate, tags, relatedRecordId, relatedRecordType } = req.body;
        if (!patientAddress || !title || !content) {
            res.status(400).json({
                success: false,
                message: 'Patient address, title, and content are required'
            });
            return;
        }
        const patient = await User_1.User.findOne({
            walletAddress: patientAddress.toLowerCase()
        });
        if (!patient) {
            res.status(404).json({
                success: false,
                message: 'Patient not found'
            });
            return;
        }
        const noteId = `NOTE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const note = await DoctorNote_1.DoctorNote.create({
            noteId,
            doctorAddress,
            doctorName,
            patientAddress: patientAddress.toLowerCase(),
            patientName: patient.name,
            title,
            content,
            category: category || 'general',
            priority: priority || 'medium',
            isPrivate: isPrivate || false,
            tags: tags || [],
            relatedRecordId,
            relatedRecordType
        });
        logger_1.logger.info(`Doctor note created: ${noteId} for patient ${patientAddress}`);
        res.status(201).json({
            success: true,
            message: 'Note created successfully',
            data: note
        });
    }
    catch (error) {
        logger_1.logger.error('Error creating note:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create note',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.put('/:noteId', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const { noteId } = req.params;
        const { title, content, category, priority, isPrivate, tags, relatedRecordId, relatedRecordType } = req.body;
        const updateData = {};
        if (title !== undefined)
            updateData.title = title;
        if (content !== undefined)
            updateData.content = content;
        if (category !== undefined)
            updateData.category = category;
        if (priority !== undefined)
            updateData.priority = priority;
        if (isPrivate !== undefined)
            updateData.isPrivate = isPrivate;
        if (tags !== undefined)
            updateData.tags = tags;
        if (relatedRecordId !== undefined)
            updateData.relatedRecordId = relatedRecordId;
        if (relatedRecordType !== undefined)
            updateData.relatedRecordType = relatedRecordType;
        const note = await DoctorNote_1.DoctorNote.findOneAndUpdate({ noteId, doctorAddress }, updateData, { new: true });
        if (!note) {
            res.status(404).json({
                success: false,
                message: 'Note not found'
            });
            return;
        }
        logger_1.logger.info(`Doctor note updated: ${noteId}`);
        res.json({
            success: true,
            message: 'Note updated successfully',
            data: note
        });
    }
    catch (error) {
        logger_1.logger.error('Error updating note:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update note',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.delete('/:noteId', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const { noteId } = req.params;
        const note = await DoctorNote_1.DoctorNote.findOneAndDelete({
            noteId,
            doctorAddress
        });
        if (!note) {
            res.status(404).json({
                success: false,
                message: 'Note not found'
            });
            return;
        }
        logger_1.logger.info(`Doctor note deleted: ${noteId}`);
        res.json({
            success: true,
            message: 'Note deleted successfully'
        });
    }
    catch (error) {
        logger_1.logger.error('Error deleting note:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete note',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
router.get('/stats/summary', auth_1.authenticateToken, (0, auth_1.requireRole)([constants_1.UserRole.DOCTOR]), async (req, res) => {
    try {
        const doctorAddress = req.user?.walletAddress?.toLowerCase();
        const stats = await DoctorNote_1.DoctorNote.aggregate([
            { $match: { doctorAddress } },
            {
                $facet: {
                    byCategory: [
                        { $group: { _id: '$category', count: { $sum: 1 } } }
                    ],
                    byPriority: [
                        { $group: { _id: '$priority', count: { $sum: 1 } } }
                    ],
                    overall: [
                        {
                            $group: {
                                _id: null,
                                total: { $sum: 1 },
                                patients: { $addToSet: '$patientAddress' }
                            }
                        },
                        {
                            $project: {
                                total: 1,
                                uniquePatients: { $size: '$patients' }
                            }
                        }
                    ],
                    recentNotes: [
                        { $sort: { createdAt: -1 } },
                        { $limit: 5 },
                        {
                            $project: {
                                noteId: 1,
                                title: 1,
                                patientName: 1,
                                category: 1,
                                priority: 1,
                                createdAt: 1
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
        logger_1.logger.error('Error fetching notes stats:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notes statistics',
            error: error instanceof Error ? error.message : 'Unknown error'
        });
    }
});
exports.default = router;
//# sourceMappingURL=notes.js.map