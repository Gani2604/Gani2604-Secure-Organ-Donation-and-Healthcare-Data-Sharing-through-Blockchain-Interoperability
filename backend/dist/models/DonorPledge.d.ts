import mongoose, { Document } from 'mongoose';
import { BloodType, OrganType, DonorStatus } from '../config/constants';
export interface IDonorPledge extends Document {
    donorAddress: string;
    registeredBy?: string;
    relation?: string;
    name: string;
    age: number;
    bloodType: BloodType;
    organs: OrganType[];
    medicalHistoryHash: string;
    blockchainTxHash?: string;
    status: DonorStatus;
    verifiedBy?: string;
    verificationNotes?: string;
    contactInfo: string;
    emergencyContact?: {
        name: string;
        phone: string;
        relation: string;
    };
    consentDocument?: string;
    createdAt: Date;
    verifiedAt?: Date;
    updatedAt: Date;
}
export declare const DonorPledge: mongoose.Model<IDonorPledge, {}, {}, {}, mongoose.Document<unknown, {}, IDonorPledge, {}, {}> & IDonorPledge & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=DonorPledge.d.ts.map