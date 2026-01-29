import { Request, Response, NextFunction } from 'express';

/**
 * Development-only authentication bypass
 * WARNING: Remove this in production!
 */
export const devAuthBypass = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // In development mode, bypass authentication
  if (process.env.NODE_ENV === 'development') {
    console.log('⚠️ DEV MODE: Bypassing authentication for', req.path);
    next();
    return;
  }
  
  // In production, require authentication
  res.status(401).json({
    success: false,
    message: 'Authentication required'
  });
};
