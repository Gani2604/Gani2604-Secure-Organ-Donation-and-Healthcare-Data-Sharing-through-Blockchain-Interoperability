import { Request, Response, NextFunction } from 'express';
import { IUser } from '../models/User';
import { UserRole } from '../config/constants';
export interface AuthRequest extends Request {
    user?: IUser;
    walletAddress?: string;
}
export declare const authenticate: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const requireRole: (allowedRoles: UserRole[]) => (req: AuthRequest, res: Response, next: NextFunction) => void;
export declare const verifyWalletSignature: (req: Request, res: Response, next: NextFunction) => void;
export declare const generateToken: (user: IUser) => string;
export declare const generateNonce: () => string;
export declare const generateSignatureMessage: (walletAddress: string, nonce: string) => string;
export declare const requireOwnership: (addressField?: string) => (req: AuthRequest, res: Response, next: NextFunction) => void;
export declare const optionalAuth: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
export declare const authenticateToken: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>;
//# sourceMappingURL=auth.d.ts.map