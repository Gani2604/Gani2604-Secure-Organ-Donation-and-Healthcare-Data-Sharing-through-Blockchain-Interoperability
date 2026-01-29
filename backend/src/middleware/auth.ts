import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User';
import { UserRole, JWT_CONFIG } from '../config/constants';
import { logger } from '../utils/logger';
import { blockchainConfig } from '../config/blockchain';

/**
 * Extended Request interface with user information
 */
export interface AuthRequest extends Request {
  user?: IUser;
  walletAddress?: string;
}

/**
 * JWT Payload interface
 */
interface JWTPayload {
  walletAddress: string;
  role: UserRole;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

/**
 * Authentication middleware - verifies JWT token
 */
export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Try to get token from multiple sources (in order of priority)
    let token: string | undefined;
    
    if (req.headers.authorization) {
      token = req.headers.authorization as string;
    } else if (req.headers['x-access-token']) {
      token = req.headers['x-access-token'] as string;
    } else if (req.cookies?.token) {
      token = req.cookies.token;
    } else if (req.query?.token) {
      token = req.query.token as string;
    }
    
    // Log token parse attempt (BEFORE normalization)
    console.info('[AUTH] Token parse attempt:', token ? token.slice(0, 8) + '...' : 'NO TOKEN');
    
    if (!token) {
      console.warn('[AUTH] No token provided');
      res.status(401).json({
        success: false,
        error: 'Token missing',
        code: 'AUTH_NO_TOKEN',
        message: 'No token provided'
      });
      return;
    }
    
    // ROBUST NORMALIZATION PIPELINE (in order):
    
    // Step 1: Convert to string and trim whitespace
    token = String(token).trim();
    
    // Step 2: Remove surrounding quotes (single or double)
    token = token.replace(/^["']|["']$/g, '');
    
    // Step 3: Remove "Bearer " prefix (case-insensitive)
    if (/^Bearer\s+/i.test(token)) {
      token = token.replace(/^Bearer\s+/i, '');
    }
    
    // Step 4: Remove vendor prefixes like "metamask:" or "metamask "
    token = token.replace(/^metamask[:\s]?/i, '');
    
    // Step 5: Remove any remaining wrapping quotes (double-quoted tokens)
    token = token.replace(/^["']|["']$/g, '');
    
    console.info('[AUTH] Normalized token:', token.slice(0, 8) + '...');
    
    // DEVELOPMENT BYPASS: Allow 'metamask-authenticated' token for local development
    if (token === 'metamask-authenticated' && process.env.NODE_ENV === 'development') {
      console.info(`⚠️ DEV MODE: Bypassing authentication`);
      const walletAddress = req.headers['x-wallet-address'] as string || '0x31f29a8490c37b3ab3831a9ce8c8964482d79668';
      console.info(`[DEV MODE] Using wallet address: ${walletAddress}`);
      
      // Find or create user
      let user = await User.findByWallet(walletAddress.toLowerCase());
      
      if (!user) {
        user = new User({
          walletAddress: walletAddress.toLowerCase(),
          role: UserRole.ADMIN,
          name: 'Dev Admin',
          email: `${walletAddress}@dev.local`,
          verified: true
        });
        await user.save();
        console.info(`[DEV MODE] Created development user: ${walletAddress}`);
      }
      
      req.user = user;
      req.walletAddress = user.walletAddress;
      console.info(`[DEV MODE] Authenticated user: ${user.walletAddress} (${user.role})`);
      next();
      return;
    }
    
    // Verify JWT token
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
      
      console.info(`[AUTH] JWT validated for wallet: ${decoded.walletAddress} role: ${decoded.role}`);
      
      // Find user in database
      const user = await User.findByWallet(decoded.walletAddress);
      
      if (!user) {
        console.warn(`[AUTH] User not found for wallet: ${decoded.walletAddress}`);
        res.status(401).json({
          success: false,
          error: 'Invalid token',
          code: 'AUTH_USER_NOT_FOUND',
          message: 'User not found'
        });
        return;
      }

      if (!user.verified) {
        console.warn(`[AUTH] Unverified user attempted access: ${user.walletAddress}`);
        res.status(401).json({
          success: false,
          error: 'Invalid token',
          code: 'AUTH_USER_UNVERIFIED',
          message: 'User account not verified'
        });
        return;
      }

      // Attach user to request
      req.user = user;
      req.walletAddress = user.walletAddress;
      
      console.info(`[AUTH] ✅ Authenticated user: ${user.walletAddress} (${user.role})`);
      next();
      
    } catch (jwtError: any) {
      console.error('[AUTH] JWT validation failed:', jwtError.message);
      console.error('[AUTH] Error type:', jwtError.name);
      
      if (jwtError instanceof jwt.JsonWebTokenError) {
        res.status(401).json({
          success: false,
          error: 'Invalid token',
          code: jwtError.name === 'JsonWebTokenError' && jwtError.message === 'jwt malformed' ? 'AUTH_JWT_MALFORMED' : 'AUTH_INVALID_TOKEN',
          reason: jwtError.message,
          message: `Invalid token: ${jwtError.message}`
        });
      } else if (jwtError instanceof jwt.TokenExpiredError) {
        res.status(401).json({
          success: false,
          error: 'Token expired',
          code: 'AUTH_TOKEN_EXPIRED',
          reason: jwtError.message,
          message: 'Token expired'
        });
      } else {
        throw jwtError;
      }
    }
    
  } catch (error: any) {
    console.error('[AUTH] Authentication error:', error);
    res.status(500).json({
      success: false,
      error: 'Invalid token',
      code: 'AUTH_ERROR',
      message: 'Authentication failed'
    });
  }
};

/**
 * Role-based authorization middleware
 */
export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }

      if (!allowedRoles.includes(req.user.role)) {
        logger.warn(`Access denied for ${req.user.walletAddress} - Required: ${allowedRoles}, Has: ${req.user.role}`);
        res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
          required: allowedRoles,
          current: req.user.role
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Authorization error:', error);
      res.status(500).json({
        success: false,
        message: 'Authorization failed'
      });
    }
  };
};

/**
 * Wallet signature verification middleware
 */
export const verifyWalletSignature = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  try {
    const { walletAddress, signature, message } = req.body;

    if (!walletAddress || !signature || !message) {
      res.status(400).json({
        success: false,
        message: 'Missing required fields: walletAddress, signature, message'
      });
      return;
    }

    // DEVELOPMENT BYPASS: Accept 'dev-signature' in development mode
    if (signature === 'dev-signature' && process.env.NODE_ENV === 'development') {
      console.info(`⚠️ DEV MODE: Bypassing signature verification for ${walletAddress}`);
      next();
      return;
    }

    // Verify signature using ethers
    const isValid = blockchainConfig.verifySignature(message, signature, walletAddress);

    if (!isValid) {
      logger.warn(`Invalid signature for wallet: ${walletAddress}`);
      res.status(401).json({
        success: false,
        message: 'Invalid wallet signature'
      });
      return;
    }

    logger.info(`Valid signature verified for wallet: ${walletAddress}`);
    next();
    
  } catch (error) {
    logger.error('Signature verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Signature verification failed'
    });
  }
};

/**
 * Generate JWT token for authenticated user
 */
export const generateToken = (user: IUser): string => {
  const payload: Omit<JWTPayload, 'iat' | 'exp'> = {
    walletAddress: user.walletAddress,
    role: user.role,
    iss: JWT_CONFIG.ISSUER,
    aud: JWT_CONFIG.AUDIENCE
  };

  return jwt.sign(payload, process.env.JWT_SECRET!, {
    expiresIn: JWT_CONFIG.EXPIRES_IN,
    algorithm: JWT_CONFIG.ALGORITHM
  } as jwt.SignOptions);
};

/**
 * Generate nonce for wallet signature challenge
 */
export const generateNonce = (): string => {
  return Math.floor(Math.random() * 1000000).toString();
};

/**
 * Generate signature message for authentication
 */
export const generateSignatureMessage = (walletAddress: string, nonce: string): string => {
  const timestamp = new Date().toISOString();
  return `MedLink Authentication Request
  
Wallet Address: ${walletAddress}
Nonce: ${nonce}
Timestamp: ${timestamp}

By signing this message, you are authenticating with the MedLink platform.
This signature will not trigger any blockchain transaction or cost any gas fees.`;
};

/**
 * Middleware to check if user owns the resource (wallet address match)
 */
export const requireOwnership = (addressField: string = 'walletAddress') => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
        return;
      }

      const resourceAddress = req.params[addressField] || req.body[addressField];
      
      if (!resourceAddress) {
        res.status(400).json({
          success: false,
          message: `Missing ${addressField} parameter`
        });
        return;
      }

      // Admin can access any resource
      if (req.user.role === UserRole.ADMIN) {
        next();
        return;
      }

      // Check if user owns the resource
      if (req.user.walletAddress.toLowerCase() !== resourceAddress.toLowerCase()) {
        logger.warn(`Ownership check failed for ${req.user.walletAddress} accessing ${resourceAddress}`);
        res.status(403).json({
          success: false,
          message: 'Access denied - you can only access your own resources'
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Ownership check error:', error);
      res.status(500).json({
        success: false,
        message: 'Ownership verification failed'
      });
    }
  };
};

/**
 * Optional authentication middleware (doesn't fail if no token)
 */
export const optionalAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload;
      const user = await User.findByWallet(decoded.walletAddress);
      
      if (user && user.verified) {
        req.user = user;
        req.walletAddress = user.walletAddress;
      }
    } catch (error) {
      // Ignore token errors for optional auth
      logger.debug('Optional auth token error (ignored):', error);
    }

    next();
  } catch (error) {
    logger.error('Optional auth error:', error);
    next();
  }
};

/**
 * Backward compatibility alias
 */
export const authenticateToken = authenticate;