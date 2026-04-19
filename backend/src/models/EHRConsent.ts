import mongoose, { Document, Schema } from 'mongoose'

export interface IEHRConsent extends Document {
  consentId: string
  patientAddress: string
  doctorAddress: string
  recordIds?: 'all' | string[]
  purpose: string
  grantedAt: string
  expiresAt?: string | null
  isActive: boolean
  txHash?: string
  revokedAt?: string
  revokeTxHash?: string
}

const EHRConsentSchema = new Schema<IEHRConsent>(
  {
    consentId: { type: String, required: true, unique: true, index: true },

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

    recordIds: { type: Schema.Types.Mixed, default: 'all' },

    purpose: { type: String, required: true, trim: true, default: 'EHR access' },
    grantedAt: { type: String, required: true },
    expiresAt: { type: String, default: null },

    isActive: { type: Boolean, default: true, index: true },

    txHash: { type: String, default: '' },
    revokedAt: { type: String, default: '' },
    revokeTxHash: { type: String, default: '' }
  },
  { timestamps: false }
)

EHRConsentSchema.index({ patientAddress: 1, doctorAddress: 1, isActive: 1 })

export const EHRConsent = mongoose.model<IEHRConsent>('EHRConsent', EHRConsentSchema)
