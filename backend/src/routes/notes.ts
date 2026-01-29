import express, { Response } from 'express';
import { authenticateToken as authenticate, requireRole, AuthRequest } from '../middleware/auth';
import { UserRole } from '../config/constants';
import { DoctorNote } from '../models/DoctorNote';
import { User } from '../models/User';
import { logger } from '../utils/logger';

const router = express.Router();

/**
 * @route   GET /api/notes
 * @desc    Get doctor's notes with filters and pagination
 * @access  Private (Doctor only)
 */
router.get('/', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    const {
      patientAddress,
      category,
      priority,
      searchQuery,
      tags,
      fromDate,
      toDate,
      page = '1',
      limit = '20',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    const query: any = { doctorAddress };

    if (patientAddress) {
      query.patientAddress = (patientAddress as string).toLowerCase();
    }

    if (category) {
      query.category = category;
    }

    if (priority) {
      query.priority = priority;
    }

    if (tags) {
      const tagArray = (tags as string).split(',');
      query.tags = { $in: tagArray };
    }

    // Text search in title and content
    if (searchQuery) {
      query.$or = [
        { title: { $regex: searchQuery, $options: 'i' } },
        { content: { $regex: searchQuery, $options: 'i' } }
      ];
    }

    // Date range filter
    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) {
        query.createdAt.$gte = new Date(fromDate as string);
      }
      if (toDate) {
        query.createdAt.$lte = new Date(toDate as string);
      }
    }

    // Pagination
    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    // Sort
    const sort: any = {};
    sort[sortBy as string] = sortOrder === 'asc' ? 1 : -1;

    // Execute query
    const [notes, total] = await Promise.all([
      DoctorNote.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      DoctorNote.countDocuments(query)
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
  } catch (error) {
    logger.error('Error fetching notes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notes',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/notes/patient/:patientAddress
 * @desc    Get all notes for a specific patient
 * @access  Private (Doctor only)
 */
router.get('/patient/:patientAddress', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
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

    const notes = await DoctorNote.find({
      doctorAddress,
      patientAddress: patientAddress.toLowerCase()
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: notes
    });
  } catch (error) {
    logger.error('Error fetching patient notes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch patient notes',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/notes/:noteId
 * @desc    Get single note by ID
 * @access  Private (Doctor only)
 */
router.get('/:noteId', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    const { noteId } = req.params;

    const note = await DoctorNote.findOne({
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
  } catch (error) {
    logger.error('Error fetching note:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch note',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   POST /api/notes
 * @desc    Create new doctor note
 * @access  Private (Doctor only)
 */
router.post('/', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    const doctorName = req.user?.name;

    const {
      patientAddress,
      title,
      content,
      category,
      priority,
      isPrivate,
      tags,
      relatedRecordId,
      relatedRecordType
    } = req.body;

    if (!patientAddress || !title || !content) {
      res.status(400).json({
        success: false,
        message: 'Patient address, title, and content are required'
      });
      return;
    }

    // Fetch patient details
    const patient = await User.findOne({ 
      walletAddress: patientAddress.toLowerCase() 
    });

    if (!patient) {
      res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
      return;
    }

    // Generate note ID
    const noteId = `NOTE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Create note
    const note = await DoctorNote.create({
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

    logger.info(`Doctor note created: ${noteId} for patient ${patientAddress}`);

    res.status(201).json({
      success: true,
      message: 'Note created successfully',
      data: note
    });
  } catch (error) {
    logger.error('Error creating note:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create note',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   PUT /api/notes/:noteId
 * @desc    Update doctor note
 * @access  Private (Doctor only)
 */
router.put('/:noteId', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    const { noteId } = req.params;
    const {
      title,
      content,
      category,
      priority,
      isPrivate,
      tags,
      relatedRecordId,
      relatedRecordType
    } = req.body;

    // Build update object
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (category !== undefined) updateData.category = category;
    if (priority !== undefined) updateData.priority = priority;
    if (isPrivate !== undefined) updateData.isPrivate = isPrivate;
    if (tags !== undefined) updateData.tags = tags;
    if (relatedRecordId !== undefined) updateData.relatedRecordId = relatedRecordId;
    if (relatedRecordType !== undefined) updateData.relatedRecordType = relatedRecordType;

    const note = await DoctorNote.findOneAndUpdate(
      { noteId, doctorAddress },
      updateData,
      { new: true }
    );

    if (!note) {
      res.status(404).json({
        success: false,
        message: 'Note not found'
      });
      return;
    }

    logger.info(`Doctor note updated: ${noteId}`);

    res.json({
      success: true,
      message: 'Note updated successfully',
      data: note
    });
  } catch (error) {
    logger.error('Error updating note:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update note',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   DELETE /api/notes/:noteId
 * @desc    Delete doctor note
 * @access  Private (Doctor only)
 */
router.delete('/:noteId', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();
    const { noteId } = req.params;

    const note = await DoctorNote.findOneAndDelete({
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

    logger.info(`Doctor note deleted: ${noteId}`);

    res.json({
      success: true,
      message: 'Note deleted successfully'
    });
  } catch (error) {
    logger.error('Error deleting note:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete note',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * @route   GET /api/notes/stats/summary
 * @desc    Get notes statistics for doctor
 * @access  Private (Doctor only)
 */
router.get('/stats/summary', authenticate, requireRole([UserRole.DOCTOR]), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorAddress = req.user?.walletAddress?.toLowerCase();

    const stats = await DoctorNote.aggregate([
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
  } catch (error) {
    logger.error('Error fetching notes stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notes statistics',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;
