import mongoose, { Document } from 'mongoose';
export interface IEHRRecord extends Document {
    patientAddress: string;
    encryptedData: string;
    dataHash: string;
    uploadedBy: string;
    consentedDoctors: string[];
    blockchainTxHash?: string;
    fhirData?: any;
    title: string;
    description: string;
    category: 'diagnostic' | 'treatment' | 'prescription' | 'imaging' | 'lab_results' | 'general';
    ipfsHash?: string;
    accessLog: Array<{
        doctorAddress: string;
        accessedAt: Date;
        purpose: string;
    }>;
    createdAt: Date;
    lastAccessedAt?: Date;
    expiryDate?: Date;
    updatedAt: Date;
    isExpired: () => boolean;
}
export declare const EHRRecord: mongoose.Model<IEHRRecord, {}, {}, {}, mongoose.Document<unknown, {}, IEHRRecord, {}, {}> & IEHRRecord & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=EHRRecord.d.ts.map