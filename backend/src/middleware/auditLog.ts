import { Request, Response, NextFunction } from 'express';
import { AuditLog } from '../models/AuditLog';
import { logger } from '../utils/logger';

/**
 * Audit Log Middleware
 * Automatically logs admin actions for compliance and security monitoring
 */

interface AuditLogOptions {
  action: string;
  resource: string;
  description?: string;
  includeBody?: boolean;
  includeQuery?: boolean;
}

/**
 * Create audit log middleware
 * Usage: router.post('/pause', auditLog({ action: 'PAUSE', resource: 'Contract' }), ...)
 */
export const auditLog = (options: AuditLogOptions) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    const originalJson = res.json.bind(res);

    // Capture response
    let responseData: any = null;
    let statusCode = 200;

    res.json = function (data: any) {
      responseData = data;
      statusCode = res.statusCode;
      return originalJson(data);
    };

    // Continue to next middleware/route handler
    next();

    // After response is sent, log the audit entry
    res.on('finish', async () => {
      try {
        const user = (req as any).user;
        if (!user) {
          logger.warn('⚠️ Audit log: No user found in request');
          return;
        }

        // Determine if action was successful
        const status = statusCode >= 200 && statusCode < 300 ? 'success' : 'failure';
        const errorMessage = status === 'failure' && responseData?.message 
          ? responseData.message 
          : undefined;

        // Build description
        let description = options.description || `${options.action} on ${options.resource}`;
        
        // Add resource ID if available
        const resourceId = req.params.id || req.params.contractName || 
                          req.body.contractName || req.body.notificationId ||
                          req.params.notificationId || undefined;

        // Build metadata
        const metadata: any = {
          duration: Date.now() - startTime,
          method: req.method,
          path: req.path,
          statusCode
        };

        if (options.includeBody && req.body) {
          metadata.body = sanitizeData(req.body);
        }

        if (options.includeQuery && req.query) {
          metadata.query = req.query;
        }

        // Build changes object (for UPDATE actions)
        let changes = undefined;
        if (options.action === 'UPDATE' && req.body) {
          changes = {
            fields: Object.keys(req.body),
            values: sanitizeData(req.body)
          };
        }

        // Create audit log entry
        const auditLogEntry = new AuditLog({
          logId: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          user: {
            userId: user._id.toString(),
            walletAddress: user.walletAddress,
            email: user.email,
            role: user.role
          },
          action: options.action,
          resource: options.resource,
          resourceId,
          details: {
            description,
            changes,
            metadata
          },
          ipAddress: req.ip || req.socket.remoteAddress,
          userAgent: req.get('user-agent'),
          status,
          errorMessage,
          timestamp: new Date()
        });

        await auditLogEntry.save();
        
        logger.info(`📝 Audit: ${user.role} ${options.action} ${options.resource} - ${status}`);
      } catch (error) {
        logger.error('❌ Failed to create audit log:', error);
        // Don't throw - audit logging should not break the app
      }
    });
  };
};

/**
 * Sanitize sensitive data before logging
 */
function sanitizeData(data: any): any {
  if (!data || typeof data !== 'object') return data;

  const sanitized = { ...data };
  const sensitiveFields = ['password', 'privateKey', 'secret', 'token', 'apiKey'];

  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = '***REDACTED***';
    }
  }

  return sanitized;
}

/**
 * Manual audit log creation (for non-middleware scenarios)
 */
export const createAuditLog = async (
  user: any,
  action: string,
  resource: string,
  description: string,
  options?: {
    resourceId?: string;
    changes?: any;
    metadata?: any;
    ipAddress?: string;
    userAgent?: string;
    status?: 'success' | 'failure';
    errorMessage?: string;
  }
) => {
  try {
    const auditLogEntry = new AuditLog({
      logId: `LOG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      user: {
        userId: user._id.toString(),
        walletAddress: user.walletAddress,
        email: user.email,
        role: user.role
      },
      action,
      resource,
      resourceId: options?.resourceId,
      details: {
        description,
        changes: options?.changes,
        metadata: options?.metadata
      },
      ipAddress: options?.ipAddress,
      userAgent: options?.userAgent,
      status: options?.status || 'success',
      errorMessage: options?.errorMessage,
      timestamp: new Date()
    });

    await auditLogEntry.save();
    logger.info(`📝 Audit: ${user.role} ${action} ${resource}`);
    
    return auditLogEntry;
  } catch (error) {
    logger.error('❌ Failed to create audit log:', error);
    throw error;
  }
};
