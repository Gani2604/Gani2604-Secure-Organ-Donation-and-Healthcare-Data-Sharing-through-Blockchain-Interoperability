import mongoose, { Document } from 'mongoose';
import { ZKProofType } from '../config/constants';
export interface IZKProof extends Document {
    patientAddress: string;
    proofType: ZKProofType;
    organType?: string;
    proofValid?: boolean;
    eligible?: boolean;
    proofData: {
        proof: any;
        publicSignals: any[];
        verificationKey?: any;
    };
    verified: boolean;
    verifiedBy?: string;
    verificationNotes?: string;
    metadata: {
        circuitId?: string;
        proofSystem?: 'groth16' | 'plonk' | 'stark';
        constraints?: number;
    };
    createdAt: Date;
    expiresAt: Date;
    verifiedAt?: Date;
    updatedAt: Date;
    isExpired: () => boolean;
}
export declare const ZKProof: mongoose.Model<IZKProof, {}, {}, {}, mongoose.Document<unknown, {}, IZKProof, {}, {}> & IZKProof & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=ZKProof.d.ts.map