import { Document, Model } from 'mongoose';
import { UserRole } from '../config/constants';
export interface IUser extends Document {
    walletAddress: string;
    role: UserRole;
    name: string;
    email: string;
    phone?: string;
    hospitalId?: string;
    verified: boolean;
    isActive: boolean;
    profilePicture?: string;
    nonce?: string;
    lastLogin?: Date;
    createdAt: Date;
    updatedAt: Date;
    generateNonce: () => Promise<IUser>;
    updateLastLogin: () => Promise<IUser>;
    verify: () => Promise<IUser>;
    toPublicProfile: () => Record<string, any>;
}
interface IUserModel extends Model<IUser> {
    findByWallet(walletAddress: string): Promise<IUser | null>;
    findVerifiedByRole(role: UserRole): Promise<IUser[]>;
    findByHospital(hospitalId: string): Promise<IUser[]>;
}
export declare const User: IUserModel;
export {};
//# sourceMappingURL=User.d.ts.map