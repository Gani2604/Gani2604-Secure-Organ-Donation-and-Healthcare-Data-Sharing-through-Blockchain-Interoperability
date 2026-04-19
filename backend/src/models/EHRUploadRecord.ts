import mongoose, { Document, Schema } from 'mongoose'

export interface IEHRUploadRecord extends Document {
  recordId: string
  patientAddress: string
  doctorAddress: string
  recordType: string
  description?: string
  hospitalName?: string
  dateOfRecord?: string
  fileName: string
  fileSize: number
  mimeType: string
  encryptedFile: string
  encryptionKey: string
  encryptionIv: string
  encryptionTag: string
  fileHash: string
  txHash?: string
  isVerified: boolean
  verifiedBy?: string
  verifiedAt?: string
  uploadedAt: string
}

const EHRUploadRecordSchema = new Schema<IEHRUploadRecord>(
  {
    recordId: { type: String, required: true, unique: true, index: true },

    patientAddress: {
      type: String,
      required: true,
      lowercase: true,
      match: /^0x[a-fA-F0-9]{40}$/,
      index: true
    },

    doctorAddress: {
      type: String,
      required: true,
      lowercase: true,
      match: /^0x[a-fA-F0-9]{40}$/,
      index: true
    },

    recordType: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    hospitalName: { type: String, default: '' },
    dateOfRecord: { type: String, default: '' },

    fileName: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },

    encryptedFile: { type: String, required: true },
    encryptionKey: { type: String, required: true },
    encryptionIv: { type: String, required: true },
    encryptionTag: { type: String, required: true },

    fileHash: { type: String, required: true, index: true },
    txHash: { type: String, default: '' },

    isVerified: { type: Boolean, default: false, index: true },
    verifiedBy: { type: String, default: '' },
    verifiedAt: { type: String, default: '' },

    uploadedAt: { type: String, required: true, index: true }
  },
  {
    timestamps: false
  }
)

EHRUploadRecordSchema.index({ patientAddress: 1, uploadedAt: -1 })

export const EHRUploadRecord = mongoose.model<IEHRUploadRecord>('EHRUploadRecord', EHRUploadRecordSchema)
