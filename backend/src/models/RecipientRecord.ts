import mongoose, { Schema, Document } from 'mongoose';

export interface IRecipientRecord extends Document {
  hospitalId: string; // Hospital B managing this recipient
  recipientId: string; // Internal hospital recipient ID
  
  // Encrypted sensitive data (NEVER shared without consent)
  encryptedData: {
    recipientName: string;
    recipientContact: string;
    medicalHistory: string;
  };
  
  // Medical data for internal use
  medicalInfo: {
    bloodGroup: string;
    tissueType: string;
    organNeeded: string; // KIDNEY, LIVER, HEART, LUNGS, PANCREAS, INTESTINE
    urgencyLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    medicalJustification: string;
    compatibilityRequirements: any;
  };
  
  // ZKP proof data (proves recipient eligibility)
  zkpProof: {
    commitment: string;
    proof: string;
    proofId: string;
    generatedAt: Date;
  };
  
  status: 'WAITING' | 'MATCHED' | 'TRANSPLANTED' | 'WITHDRAWN';
  createdAt: Date;
  updatedAt: Date;
}

const RecipientRecordSchema: Schema = new Schema({
  hospitalId: { 
    type: String, 
    required: true,
    index: true
  },
  recipientId: { 
    type: String, 
    required: true 
  },
  encryptedData: {
    recipientName: String,
    recipientContact: String,
    medicalHistory: String
  },
  medicalInfo: {
    bloodGroup: { type: String, required: true },
    tissueType: { type: String, required: true },
    organNeeded: { type: String, required: true },
    urgencyLevel: { 
      type: String, 
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      required: true 
    },
    medicalJustification: { type: String, required: true },
    compatibilityRequirements: Schema.Types.Mixed
  },
  zkpProof: {
    commitment: String,
    proof: String,
    proofId: { type: String, unique: true },
    generatedAt: Date
  },
  status: { 
    type: String, 
    enum: ['WAITING', 'MATCHED', 'TRANSPLANTED', 'WITHDRAWN'],
    default: 'WAITING'
  }
}, { timestamps: true });

export default mongoose.model<IRecipientRecord>('RecipientRecord', RecipientRecordSchema);
