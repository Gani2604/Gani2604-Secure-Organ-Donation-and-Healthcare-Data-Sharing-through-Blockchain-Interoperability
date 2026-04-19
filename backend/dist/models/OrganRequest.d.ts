import mongoose, { Document } from 'mongoose';
import { OrganType, BloodType, UrgencyLevel, RequestStatus } from '../config/constants';
export interface IOrganRequest extends Document {
    patientAddress: string;
    patientName?: string;
    age?: number;
    contactPhone?: string;
    organType: OrganType;
    urgency: UrgencyLevel;
    bloodType: BloodType;
    medicalReport: string;
    medicalReportHash: string;
    matchedDonorId?: string;
    excludedDonorPledgeIds?: mongoose.Types.ObjectId[];
    excludedDonorAddresses?: string[];
    blockchainTxHash?: string;
    status: RequestStatus;
    priority: number;
    hospitalId: string;
    doctorNotes?: string;
    estimatedWaitTime?: number;
    createdAt: Date;
    matchedAt?: Date;
    completedAt?: Date;
    updatedAt: Date;
    calculatePriority: () => number;
}
export declare const OrganRequest: mongoose.Model<IOrganRequest, {}, {}, {}, mongoose.Document<unknown, {}, IOrganRequest, {}, {}> & IOrganRequest & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=OrganRequest.d.ts.map