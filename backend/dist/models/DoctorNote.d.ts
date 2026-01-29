import mongoose, { Document } from 'mongoose';
export interface IDoctorNote extends Document {
    noteId: string;
    doctorAddress: string;
    doctorName?: string;
    patientAddress: string;
    patientName?: string;
    title: string;
    content: string;
    category: 'general' | 'diagnosis' | 'treatment' | 'follow-up' | 'consultation' | 'emergency' | 'other';
    priority: 'low' | 'medium' | 'high' | 'urgent';
    isPrivate: boolean;
    tags?: string[];
    attachments?: Array<{
        filename: string;
        url: string;
        fileType: string;
        uploadedAt: Date;
    }>;
    relatedRecordId?: string;
    relatedRecordType?: 'ehr' | 'zkp' | 'allocation' | 'consent';
    createdAt: Date;
    updatedAt: Date;
}
export declare const DoctorNote: mongoose.Model<IDoctorNote, {}, {}, {}, mongoose.Document<unknown, {}, IDoctorNote, {}, {}> & IDoctorNote & Required<{
    _id: unknown;
}> & {
    __v: number;
}, any>;
//# sourceMappingURL=DoctorNote.d.ts.map