import mongoose, { Document, Schema } from 'mongoose';

/**
 * System Configuration Model
 * Stores platform-wide configuration settings
 */

export interface IConfig extends Document {
  configId: string;
  category: string;
  settings: any;
  lastUpdated: Date;
  updatedBy: {
    userId: string;
    walletAddress: string;
    role: string;
  };
  version: number;
}

const ConfigSchema = new Schema<IConfig>({
  configId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  category: {
    type: String,
    required: true,
    enum: ['blockchain', 'security', 'notifications', 'platform'],
    unique: true
  },
  settings: {
    type: Schema.Types.Mixed,
    required: true
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  },
  updatedBy: {
    userId: { type: String, required: true },
    walletAddress: { type: String, required: true },
    role: { type: String, required: true }
  },
  version: {
    type: Number,
    default: 1
  }
}, {
  timestamps: true
});

// Default configurations
export const defaultConfigs = {
  blockchain: {
    providerUrl: process.env.WEB3_PROVIDER_URL || 'http://localhost:7545',
    networkId: 5777,
    gasLimit: 6721975,
    gasPrice: '20000000000',
    confirmations: 1,
    timeout: 30000,
    contracts: {
      AccessControl: process.env.ACCESS_CONTROL_ADDRESS || '',
      DonorRegistry: process.env.DONOR_REGISTRY_ADDRESS || '',
      OrganAllocation: process.env.ORGAN_ALLOCATION_ADDRESS || '',
      EHRRegistry: process.env.EHR_REGISTRY_ADDRESS || ''
    }
  },
  security: {
    jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
    jwtExpiresIn: '7d',
    bcryptRounds: 10,
    maxLoginAttempts: 5,
    lockoutDuration: 900000, // 15 minutes
    sessionTimeout: 3600000, // 1 hour
    corsOrigins: [process.env.FRONTEND_URL || 'http://localhost:5173'],
    rateLimiting: {
      enabled: true,
      windowMs: 900000, // 15 minutes
      maxRequests: 100
    },
    twoFactorAuth: {
      enabled: false,
      issuer: 'MedLink'
    }
  },
  notifications: {
    email: {
      enabled: true,
      provider: 'smtp',
      smtp: {
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: false,
        auth: {
          user: process.env.SMTP_USER || '',
          pass: process.env.SMTP_PASS || ''
        }
      },
      from: process.env.EMAIL_FROM || 'noreply@medlink.com',
      templates: {
        enabled: true
      }
    },
    push: {
      enabled: false,
      provider: 'firebase',
      firebase: {
        projectId: '',
        privateKey: '',
        clientEmail: ''
      }
    },
    sms: {
      enabled: false,
      provider: 'twilio',
      twilio: {
        accountSid: '',
        authToken: '',
        fromNumber: ''
      }
    }
  },
  platform: {
    name: 'MedLink Healthcare Platform',
    version: '1.0.0',
    maintenance: {
      enabled: false,
      message: 'System under maintenance. Please try again later.',
      allowedIPs: []
    },
    features: {
      donorRegistration: true,
      organAllocation: true,
      ehrManagement: true,
      consentManagement: true,
      adminDashboard: true
    },
    limits: {
      maxFileSize: 10485760, // 10MB
      maxFilesPerUpload: 5,
      maxDonorsPerBatch: 100,
      sessionTimeout: 3600000 // 1 hour
    },
    ui: {
      theme: 'light',
      logo: '',
      primaryColor: '#667eea',
      secondaryColor: '#764ba2'
    }
  }
};

export const Config = mongoose.model<IConfig>('Config', ConfigSchema);
