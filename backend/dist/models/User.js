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
exports.User = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../config/constants");
const UserSchema = new mongoose_1.Schema({
    walletAddress: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/
    },
    role: {
        type: String,
        enum: Object.values(constants_1.UserRole),
        required: true,
        default: constants_1.UserRole.PATIENT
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
        required: function () {
            return this.role === constants_1.UserRole.DOCTOR;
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
        type: String,
        trim: true
    },
    nonce: {
        type: String,
        default: function () {
            return Math.floor(Math.random() * 1000000).toString();
        }
    },
    lastLogin: {
        type: Date
    }
}, {
    timestamps: true,
    toJSON: {
        transform: function (doc, ret) {
            delete ret.nonce;
            if (ret && typeof ret === 'object' && '__v' in ret) {
                delete ret.__v;
            }
            return ret;
        }
    }
});
UserSchema.index({ walletAddress: 1, verified: 1 });
UserSchema.index({ role: 1, verified: 1 });
UserSchema.index({ hospitalId: 1 }, { sparse: true });
UserSchema.virtual('displayName').get(function () {
    return this.name;
});
UserSchema.pre('save', function (next) {
    if (this.walletAddress) {
        this.walletAddress = this.walletAddress.toLowerCase();
    }
    if (this.email) {
        this.email = this.email.toLowerCase();
    }
    next();
});
UserSchema.statics.findByWallet = function (walletAddress) {
    return this.findOne({ walletAddress: walletAddress.toLowerCase() });
};
UserSchema.statics.findVerifiedByRole = function (role) {
    return this.find({ role, verified: true });
};
UserSchema.statics.findByHospital = function (hospitalId) {
    return this.find({ hospitalId, role: constants_1.UserRole.DOCTOR, verified: true });
};
UserSchema.methods.generateNonce = function () {
    this.nonce = Math.floor(Math.random() * 1000000).toString();
    return this.save();
};
UserSchema.methods.updateLastLogin = function () {
    this.lastLogin = new Date();
    return this.save();
};
UserSchema.methods.verify = function () {
    this.verified = true;
    return this.save();
};
UserSchema.methods.toPublicProfile = function () {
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
exports.User = mongoose_1.default.model('User', UserSchema);
//# sourceMappingURL=User.js.map