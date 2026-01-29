import mongoose, { Document } from 'mongoose';
export interface IOrganAllocation extends Document {
    allocationId: string;
    patientAddress: string;
    patientName?: string;
    donorAddress: string;
    donorName?: string;
    organType: string;
    bloodType?: string;
    hospitalId?: string;
    hospitalName?: string;
    urgencyLevel: 'critical' | 'urgent' | 'high' | 'medium' | 'low';
    compatibilityScore: number;
    status: 'pending' | 'approved' | 'in-transit' | 'completed' | 'cancelled' | 'rejected';
    allocatedAt: Date;
    scheduledSurgeryDate?: Date;
    completedAt?: Date;
    cancelledAt?: Date;
    cancellationReason?: string;
    doctorAddress?: string;
    doctorName?: string;
    notes?: string;
    txHash?: string;
    createdAt: Date;
    updatedAt: Date;
}
export declare const OrganAllocation: mongoose.Model<IOrganAllocation, {}, {}, {}, mongoose.Document<unknown, {}, IOrganAllocation, {}, {}> & IOrganAllocation & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=OrganAllocation.d.ts.map