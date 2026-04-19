import mongoose, { Document, Schema, Model } from 'mongoose';
import { UserRole } from '../config/constants';

/**
 * User Interface
 */
export interface IUser extends Document {
  walletAddress: string;
  role: UserRole;
  name: string;
  email: string;
  phone?: string;
  hospitalId?: string;
  verified: boolean;
  isActive: boolean;
  profilePicture?: string;
  nonce?: string; // For wallet signature verification
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
  // instance methods
  generateNonce: () => Promise<IUser>;
  updateLastLogin: () => Promise<IUser>;
  verify: () => Promise<IUser>;
  toPublicProfile: () => Record<string, any>;
}

interface IUserModel extends Model<IUser> {
  findByWallet(walletAddress: string): Promise<IUser | null>;
  findVerifiedByRole(role: UserRole): Promise<IUser[]>;
  findByHospital(hospitalId: string): Promise<IUser[]>;
}

/**
 * User Schema
 */
const UserSchema = new Schema<IUser>({
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    match: /^0x[a-fA-F0-9]{40}$/
  },
  
  role: {
    type: String,
    enum: Object.values(UserRole),
    required: true,
    default: UserRole.PATIENT
  },
  
  name: {
    type: String,
    required: true,
    trim: true,
    minlength: 2,
    maxlength: 50,
    match: /^[a-zA-Z0-9\s.'-]+$/
  },
  
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  
  phone: {
    type: String,
    trim: true,
    match: /^\+?[\d\s\-\(\)]+$/,
    minlength: 10,
    maxlength: 20
  },
  
  hospitalId: {
    type: String,
    trim: true,
    required: function(this: IUser) {
      return this.role === UserRole.DOCTOR;
    }
  },
  
  verified: {
    type: Boolean,
    default: false,
    index: true
  },

  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  
  profilePicture: {
    type: String, // IPFS hash or URL
    trim: true
  },
  
  nonce: {
    type: String,
    default: function() {
      return Math.floor(Math.random() * 1000000).toString();
    }
  },
  
  lastLogin: {
    type: Date
  }
}, {
  timestamps: true,
  toJSON: {
    transform: function(doc: any, ret: any) {
      delete ret.nonce;
      if (ret && typeof ret === 'object' && '__v' in ret) {
        delete (ret as any).__v;
      }
      return ret;
    }
  }
});

// Indexes for performance
UserSchema.index({ walletAddress: 1, verified: 1 });
UserSchema.index({ role: 1, verified: 1 });
UserSchema.index({ hospitalId: 1 }, { sparse: true });

// Virtual for display name
UserSchema.virtual('displayName').get(function(this: IUser) {
  return this.name;
});

// Pre-save middleware
UserSchema.pre('save', function(this: IUser, next) {
  // Ensure wallet address is lowercase
  if (this.walletAddress) {
    this.walletAddress = this.walletAddress.toLowerCase();
  }
  
  // Ensure email is lowercase
  if (this.email) {
    this.email = this.email.toLowerCase();
  }
  
  next();
});

// Static methods
UserSchema.statics.findByWallet = function(walletAddress: string) {
  return this.findOne({ walletAddress: walletAddress.toLowerCase() });
};

UserSchema.statics.findVerifiedByRole = function(role: UserRole) {
  return this.find({ role, verified: true });
};

UserSchema.statics.findByHospital = function(hospitalId: string) {
  return this.find({ hospitalId, role: UserRole.DOCTOR, verified: true });
};

// Instance methods
UserSchema.methods.generateNonce = function(this: IUser) {
  this.nonce = Math.floor(Math.random() * 1000000).toString();
  return this.save();
};

UserSchema.methods.updateLastLogin = function(this: IUser) {
  this.lastLogin = new Date();
  return this.save();
};

UserSchema.methods.verify = function(this: IUser) {
  this.verified = true;
  return this.save();
};

UserSchema.methods.toPublicProfile = function(this: IUser) {
  return {
    walletAddress: this.walletAddress,
    role: this.role,
    name: this.name,
    email: this.email,
    phone: this.phone,
    hospitalId: this.hospitalId,
    verified: this.verified,
    isActive: this.isActive,
    profilePicture: this.profilePicture,
    lastLogin: this.lastLogin,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

export const User = mongoose.model<IUser, IUserModel>('User', UserSchema);