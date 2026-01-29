import mongoose, { Document, Schema } from 'mongoose';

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
  relatedRecordId?: string; // Link to EHR, ZKP, or allocation
  relatedRecordType?: 'ehr' | 'zkp' | 'allocation' | 'consent';
  createdAt: Date;
  updatedAt: Date;
}

const DoctorNoteSchema = new Schema<IDoctorNote>(
  {
    noteId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    doctorAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true
    },
    doctorName: String,
    patientAddress: {
      type: String,
      required: true,
      lowercase: true,
      index: true
    },
    patientName: String,
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200
    },
    content: {
      type: String,
      required: true,
      trim: true
    },
    category: {
      type: String,
      required: true,
      enum: ['general', 'diagnosis', 'treatment', 'follow-up', 'consultation', 'emergency', 'other'],
      default: 'general',
      index: true
    },
    priority: {
      type: String,
      required: true,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
      index: true
    },
    isPrivate: {
      type: Boolean,
      default: false
    },
    tags: [String],
    attachments: [{
      filename: String,
      url: String,
      fileType: String,
      uploadedAt: Date
    }],
    relatedRecordId: String,
    relatedRecordType: {
      type: String,
      enum: ['ehr', 'zkp', 'allocation', 'consent']
    }
  },
  {
    timestamps: true
  }
);

// Indexes for efficient queries
DoctorNoteSchema.index({ doctorAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ patientAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ doctorAddress: 1, patientAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ category: 1, priority: -1 });
DoctorNoteSchema.index({ tags: 1 });

export const DoctorNote = mongoose.model<IDoctorNote>('DoctorNote', DoctorNoteSchema);
