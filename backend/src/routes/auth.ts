import express from 'express';
import { body } from 'express-validator';
import { 
  authenticate, 
  verifyWalletSignature, 
  generateToken,
  generateNonce,
  generateSignatureMessage,
  AuthRequest
} from '../middleware/auth';
import { validate, authRateLimiter } from '../middleware/security';
import { User } from '../models/User';
import { UserRole } from '../config/constants';
import { logger, logContext } from '../utils/logger';

const router = express.Router();

/**
 * POST /api/auth/nonce
 * Generate nonce for wallet signature challenge
 */
router.post('/nonce', 
  authRateLimiter,
  validate([
    body('walletAddress')
      .isString()
      .matches(/^0x[a-fA-F0-9]{40}$/)
      .withMessage('Invalid wallet address format')
  ]),
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress } = req.body;
      
      // Find or create user
      let user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
      
      if (!user) {
        // Create new user with pending verification
        user = new User({
          walletAddress: walletAddress.toLowerCase(),
          role: UserRole.PATIENT,
          name: 'Unknown User',
          email: `${walletAddress.toLowerCase()}@temp.medlink`,
          verified: false
        });
      }
      
      // Generate new nonce
      const nonce = generateNonce();
      user.nonce = nonce;
      await user.save();
      
      const message = generateSignatureMessage(walletAddress, nonce);
      
      logContext.auth(`Nonce generated for ${walletAddress}`, walletAddress, true);
      
      res.json({
        success: true,
        nonce,
        message,
        walletAddress: walletAddress.toLowerCase()
      });
    } catch (error) {
      logger.error('Nonce generation error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to generate nonce'
      });
    }
  }
);

/**
 * POST /api/auth/register
 * Register new user with wallet signature
 */
router.post('/register',
  authRateLimiter,
  validate([
    body('walletAddress')
      .isString()
      .matches(/^0x[a-fA-F0-9]{40}$/)
      .withMessage('Invalid wallet address format'),
    body('signature')
      .isString()
      .notEmpty()
      .withMessage('Signature is required'),
    body('message')
      .isString()
      .notEmpty()
      .withMessage('Message is required'),
    body('name')
      .isString()
      .trim()
      .isLength({ min: 2, max: 50 })
      .matches(/^[a-zA-Z\s]+$/)
      .withMessage('Name must be 2-50 characters and contain only letters'),
    body('email')
      .isEmail()
      .normalizeEmail()
      .withMessage('Valid email is required'),
    body('phone')
      .optional()
      .isString()
      .matches(/^\+?[\d\s\-\(\)]+$/)
      .withMessage('Invalid phone number format'),
    body('role')
      .optional()
      .isIn(Object.values(UserRole))
      .withMessage('Invalid role'),
    body('hospitalId')
      .optional()
      .isString()
      .trim()
  ]),
  verifyWalletSignature,
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress, name, email, phone, role, hospitalId } = req.body;
      
      // Check if user already exists
      const existingUser = await User.findOne({
        $or: [
          { walletAddress: walletAddress.toLowerCase() },
          { email: email.toLowerCase() }
        ]
      });
      
      if (existingUser && existingUser.verified) {
        res.status(409).json({
          success: false,
          message: 'User already registered with this wallet or email'
        });
        return;
      }
      
      // Create or update user
      const userData = {
        walletAddress: walletAddress.toLowerCase(),
        name: name.trim(),
        email: email.toLowerCase(),
        phone: phone?.trim(),
        role: role || UserRole.PATIENT,
        hospitalId: role === UserRole.DOCTOR ? hospitalId?.trim() : undefined,
        verified: false // Will be verified by admin
      };
      
      let user;
      if (existingUser) {
        Object.assign(existingUser, userData);
        user = await existingUser.save();
      } else {
        user = new User(userData);
        await user.save();
      }
      
      logContext.auth(`User registered: ${walletAddress}`, walletAddress, true);
      
      res.status(201).json({
        success: true,
        message: 'User registered successfully. Awaiting admin verification.',
        user: user.toPublicProfile()
      });
    } catch (error) {
      logger.error('User registration error:', error);
      res.status(500).json({
        success: false,
        message: 'Registration failed'
      });
    }
  }
);

/**
 * POST /api/auth/login
 * Login with wallet signature
 */
router.post('/login',
  authRateLimiter,
  validate([
    body('walletAddress')
      .isString()
      .matches(/^0x[a-fA-F0-9]{40}$/)
      .withMessage('Invalid wallet address format'),
    body('signature')
      .isString()
      .notEmpty()
      .withMessage('Signature is required'),
    body('message')
      .isString()
      .notEmpty()
      .withMessage('Message is required')
  ]),
  verifyWalletSignature,
  async (req: express.Request, res: express.Response) => {
    try {
      const { walletAddress } = req.body;
      
      // Find user
      let user = await User.findOne({ walletAddress: walletAddress.toLowerCase() });
      
      if (!user) {
        // DEVELOPMENT MODE: Auto-create user
        if (process.env.NODE_ENV === 'development') {
          console.info(`⚠️ DEV MODE: Auto-creating user for ${walletAddress}`);

          const bodyEmail = (req.body as any)?.email;
          const devNotificationEmail = process.env.DEV_NOTIFICATION_EMAIL;
          const resolvedEmail =
            (typeof bodyEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(bodyEmail) && bodyEmail) ||
            (typeof devNotificationEmail === 'string' && devNotificationEmail.trim() ? devNotificationEmail.trim() : '') ||
            `${walletAddress.toLowerCase()}@dev.local`;

          if (resolvedEmail.endsWith('@dev.local')) {
            console.warn('⚠️ DEV MODE: User auto-created with a non-deliverable @dev.local email. Set DEV_NOTIFICATION_EMAIL to receive emails.');
          }

          user = new User({
            walletAddress: walletAddress.toLowerCase(),
            role: UserRole.ADMIN, // Default to admin in dev mode
            name: 'Dev User',
            email: resolvedEmail,
            verified: true // Auto-verify in dev mode
          });
          await user.save();
          console.info(`✅ DEV MODE: Created and verified user: ${walletAddress}`);
        } else {
          logContext.auth(`Login failed - user not found: ${walletAddress}`, walletAddress, false);
          res.status(404).json({
            success: false,
            message: 'User not registered'
          });
          return;
        }
      }
      
      // DEVELOPMENT MODE: Auto-verify user if not verified
      if (!user.verified && process.env.NODE_ENV === 'development') {
        console.info(`⚠️ DEV MODE: Auto-verifying user ${walletAddress}`);
        user.verified = true;
        await user.save();
      }
      
      if (!user.verified) {
        logContext.auth(`Login failed - user not verified: ${walletAddress}`, walletAddress, false);
        res.status(401).json({
          success: false,
          message: 'Account pending verification'
        });
        return;
      }
      
      // Update last login
      await user.updateLastLogin();
      
      // Generate JWT token
      const token = generateToken(user);
      
      logContext.auth(`Login successful: ${walletAddress}`, walletAddress, true);
      console.info(`✅ Generated JWT token for ${walletAddress} (${user.role}): ${token.slice(0, 20)}...`);
      
      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: user.toPublicProfile()
      });
    } catch (error) {
      logger.error('Login error:', error);
      res.status(500).json({
        success: false,
        message: 'Login failed'
      });
    }
  }
);

/**
 * GET /api/auth/profile
 * Get user profile (authenticated)
 */
router.get('/profile',
  authenticate,
  async (req: AuthRequest, res: express.Response) => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }
      
      res.json({
        success: true,
        user: req.user.toPublicProfile()
      });
    } catch (error) {
      logger.error('Profile fetch error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to fetch profile'
      });
    }
  }
);

/**
 * PUT /api/auth/profile
 * Update user profile (authenticated)
 */
router.put('/profile',
  authenticate,
  validate([
    body('email')
      .optional()
      .isString()
      .trim()
      .isEmail()
      .withMessage('Invalid email format'),
    body('name')
      .optional()
      .isString()
      .trim()
      .isLength({ min: 2, max: 50 })
      .matches(/^[a-zA-Z\s]+$/)
      .withMessage('Name must be 2-50 characters and contain only letters'),
    body('phone')
      .optional()
      .isString()
      .matches(/^\+?[\d\s\-\(\)]+$/)
      .withMessage('Invalid phone number format'),
    body('hospitalId')
      .optional()
      .isString()
      .trim()
  ]),
  async (req: AuthRequest, res: express.Response) => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }
      
      const { email, name, phone, hospitalId } = req.body;

      if (email) {
        const normalizedEmail = String(email).toLowerCase();
        const existing = await User.findOne({ email: normalizedEmail, _id: { $ne: req.user._id } });
        if (existing) {
          res.status(400).json({
            success: false,
            message: 'Email is already in use'
          });
          return;
        }
        req.user.email = normalizedEmail;
      }
      
      // Update allowed fields
      if (name) req.user.name = name.trim();
      if (phone) req.user.phone = phone.trim();
      if (hospitalId && req.user.role === UserRole.DOCTOR) {
        req.user.hospitalId = hospitalId.trim();
      }
      
      await req.user.save();
      
      logContext.auth(`Profile updated: ${req.user.walletAddress}`, req.user.walletAddress, true);
      
      res.json({
        success: true,
        message: 'Profile updated successfully',
        user: req.user.toPublicProfile()
      });
    } catch (error) {
      logger.error('Profile update error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to update profile'
      });
    }
  }
);

/**
 * POST /api/auth/refresh
 * Refresh JWT token
 */
router.post('/refresh',
  authenticate,
  async (req: AuthRequest, res: express.Response) => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }
      
      // Generate new token
      const token = generateToken(req.user);
      
      res.json({
        success: true,
        token,
        user: req.user.toPublicProfile()
      });
    } catch (error) {
      logger.error('Token refresh error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to refresh token'
      });
    }
  }
);

export default router;