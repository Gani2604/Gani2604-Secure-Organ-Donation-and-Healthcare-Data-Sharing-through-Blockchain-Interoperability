import mongoose, { Document, Schema } from 'mongoose';

/**
 * UserProfile Interface - Extended profile information
 */
export interface IUserProfile extends Document {
  walletAddress: string;
  bloodType?: string;
  dateOfBirth?: Date;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
  height?: number; // in cm
  weight?: number; // in kg
  allergies?: string[];
  medications?: string[];
  medicalConditions?: string[];
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  insuranceProvider?: string;
  insuranceId?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    country?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * UserProfile Schema
 */
const UserProfileSchema = new Schema<IUserProfile>({
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/,
    index: true
  },
  
  bloodType: {
    type: String,
    enum: ['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG'],
    uppercase: true
  },
  
  dateOfBirth: {
    type: Date
  },
  
  gender: {
    type: String,
    enum: ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']
  },
  
  height: {
    type: Number,
    min: 50,
    max: 300 // cm
  },
  
  weight: {
    type: Number,
    min: 20,
    max: 500 // kg
  },
  
  allergies: [{
    type: String,
    trim: true
  }],
  
  medications: [{
    type: String,
    trim: true
  }],
  
  medicalConditions: [{
    type: String,
    trim: true
  }],
  
  emergencyContactName: {
    type: String,
    trim: true
  },
  
  emergencyContactPhone: {
    type: String,
    trim: true,
    match: /^\+?[\d\s\-\(\)]+$/
  },
  
  emergencyContactRelation: {
    type: String,
    trim: true
  },
  
  insuranceProvider: {
    type: String,
    trim: true
  },
  
  insuranceId: {
    type: String,
    trim: true
  },
  
  address: {
    street: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'USA' }
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc: any, ret: any) {
      if (ret && typeof ret === 'object' && '__v' in ret) {
        delete (ret as any).__v;
      }
      return ret;
    }
  }
});

// Indexes for efficient queries
UserProfileSchema.index({ walletAddress: 1 });
UserProfileSchema.index({ bloodType: 1 });

// Static methods
UserProfileSchema.statics.findByWallet = function(walletAddress: string) {
  return this.findOne({ walletAddress: walletAddress.toLowerCase() });
};

UserProfileSchema.statics.findByBloodType = function(bloodType: string) {
  return this.find({ bloodType: bloodType.toUpperCase() });
};

export const UserProfile = mongoose.model<IUserProfile>('UserProfile', UserProfileSchema);
