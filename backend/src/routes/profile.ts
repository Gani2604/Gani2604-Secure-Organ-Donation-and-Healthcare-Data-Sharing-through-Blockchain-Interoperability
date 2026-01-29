import express from 'express'
import { body } from 'express-validator'
import { UserProfile } from '../models/UserProfile'
import { logger } from '../utils/logger'

const router = express.Router()

// Simple validation middleware (inline since we can't import from middleware/validation)
const validate = (validations: any[]) => {
  return async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
    for (const validation of validations) {
      const result = await validation.run(req)
      if (!result.isEmpty()) {
        res.status(400).json({
          success: false,
          message: 'Validation error',
          errors: result.array()
        });
        return;
      }
    }
    next();
  }
}

/**
 * GET /api/profile/:walletAddress
 * Get user profile by wallet address
 */
router.get('/:walletAddress',
  async (req: express.Request, res: express.Response) => {
    try {
      console.log(`⚠️ DEV MODE: Bypassing authentication for /${req.params.walletAddress}`)
      
      const { walletAddress } = req.params
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        })
      }

      const profile = await UserProfile.findOne({ 
        walletAddress: walletAddress.toLowerCase() 
      })
      
      if (!profile) {
        // Return empty profile structure instead of 404
        return res.json({
          success: true,
          data: {
            walletAddress: walletAddress.toLowerCase(),
            bloodType: null,
            dateOfBirth: null,
            gender: null,
            height: null,
            weight: null,
            allergies: [],
            medications: [],
            medicalConditions: [],
            emergencyContactName: null,
            emergencyContactPhone: null,
            emergencyContactRelation: null,
            insuranceProvider: null,
            insuranceId: null,
            address: {}
          }
        })
      }

      return res.json({
        success: true,
        data: profile
      })
    } catch (error) {
      logger.error('Profile fetch error:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch profile'
      })
    }
  }
)

/**
 * PUT /api/profile/:walletAddress
 * Update or create user profile
 */
router.put('/:walletAddress',
  validate([
    body('bloodType')
      .optional()
      .isIn(['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG'])
      .withMessage('Invalid blood type'),
    body('dateOfBirth')
      .optional()
      .isISO8601()
      .withMessage('Invalid date format'),
    body('gender')
      .optional()
      .isIn(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'])
      .withMessage('Invalid gender'),
    body('height')
      .optional()
      .isFloat({ min: 50, max: 300 })
      .withMessage('Height must be between 50 and 300 cm'),
    body('weight')
      .optional()
      .isFloat({ min: 20, max: 500 })
      .withMessage('Weight must be between 20 and 500 kg'),
    body('allergies')
      .optional()
      .isArray()
      .withMessage('Allergies must be an array'),
    body('medications')
      .optional()
      .isArray()
      .withMessage('Medications must be an array'),
    body('medicalConditions')
      .optional()
      .isArray()
      .withMessage('Medical conditions must be an array'),
    body('emergencyContactPhone')
      .optional()
      .matches(/^\+?[\d\s\-\(\)]+$/)
      .withMessage('Invalid phone format')
  ]),
  async (req: express.Request, res: express.Response) => {
    try {
      console.log(`⚠️ DEV MODE: Bypassing authentication for /${req.params.walletAddress}`)
      
      const { walletAddress } = req.params
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid wallet address format'
        })
      }

      const updateData = {
        walletAddress: walletAddress.toLowerCase(),
        ...req.body
      }

      // Remove undefined fields
      Object.keys(updateData).forEach(key => {
        if (updateData[key] === undefined) {
          delete updateData[key]
        }
      })

      const profile = await UserProfile.findOneAndUpdate(
        { walletAddress: walletAddress.toLowerCase() },
        updateData,
        { 
          new: true, 
          upsert: true,
          runValidators: true 
        }
      )

      logger.info(`✅ Profile updated for ${walletAddress}`)

      return res.json({
        success: true,
        message: 'Profile updated successfully',
        data: profile
      })
    } catch (error) {
      logger.error('Profile update error:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to update profile'
      })
    }
  }
)

/**
 * DELETE /api/profile/:walletAddress
 * Delete user profile (for testing/admin purposes)
 */
router.delete('/:walletAddress',
  async (req: express.Request, res: express.Response) => {
    try {
      console.log(`⚠️ DEV MODE: Bypassing authentication for delete /${req.params.walletAddress}`)
      
      const { walletAddress } = req.params

      if (!walletAddress) {
        return res.status(400).json({
          success: false,
          message: 'Wallet address is required'
        })
      }
      
      const profile = await UserProfile.findOneAndDelete({ 
        walletAddress: walletAddress.toLowerCase() 
      })

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: 'Profile not found'
        })
      }

      logger.info(`🗑️ Profile deleted for ${walletAddress}`)

      return res.json({
        success: true,
        message: 'Profile deleted successfully'
      })
    } catch (error) {
      logger.error('Profile delete error:', error)
      return res.status(500).json({
        success: false,
        message: 'Failed to delete profile'
      })
    }
  }
)

export default router
