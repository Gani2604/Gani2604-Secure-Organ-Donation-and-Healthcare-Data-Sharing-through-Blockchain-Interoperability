import mongoose, { Document } from 'mongoose';
export interface IOrganAllocation extends Document {
    allocationId: string;
    requestId?: string;
    donorPledgeId?: string;
    patientAddress: string;
    patientName?: string;
    patientAge?: number;
    donorAddress: string;
    donorName?: string;
    organType: string;
    bloodType?: string;
    hospitalId?: string;
    hospitalName?: string;
    urgencyLevel: 'critical' | 'urgent' | 'high' | 'medium' | 'low';
    compatibilityScore: number;
    bloodTypeMatch?: 'perfect' | 'compatible' | 'incompatible';
    suggestedBy?: string;
    suggestedByName?: string;
    suggestionDate?: Date;
    doctorRemarks?: string;
    adminRemarks?: string;
    rejectionReason?: string;
    status: 'pending' | 'approved' | 'rejected' | 'in-transit' | 'completed' | 'cancelled';
    allocatedAt: Date;
    approvedAt?: Date;
    approvedBy?: string;
    rejectedAt?: Date;
    rejectedBy?: string;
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