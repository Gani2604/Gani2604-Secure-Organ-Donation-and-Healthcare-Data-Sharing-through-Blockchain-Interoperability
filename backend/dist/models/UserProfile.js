"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserProfile = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const UserProfileSchema = new mongoose_1.Schema({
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
        max: 300
    },
    weight: {
        type: Number,
        min: 20,
        max: 500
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
        transform: function (doc, ret) {
            if (ret && typeof ret === 'object' && '__v' in ret) {
                delete ret.__v;
            }
            return ret;
        }
    }
});
UserProfileSchema.index({ walletAddress: 1 });
UserProfileSchema.index({ bloodType: 1 });
UserProfileSchema.statics.findByWallet = function (walletAddress) {
    return this.findOne({ walletAddress: walletAddress.toLowerCase() });
};
UserProfileSchema.statics.findByBloodType = function (bloodType) {
    return this.find({ bloodType: bloodType.toUpperCase() });
};
exports.UserProfile = mongoose_1.default.model('UserProfile', UserProfileSchema);
//# sourceMappingURL=UserProfile.js.map