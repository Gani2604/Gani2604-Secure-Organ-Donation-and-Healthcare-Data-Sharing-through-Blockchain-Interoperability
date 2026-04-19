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
exports.ZKProof = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../config/constants");
const ZKProofSchema = new mongoose_1.Schema({
    patientAddress: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    proofType: {
        type: String,
        enum: Object.values(constants_1.ZKProofType),
        required: true,
        index: true
    },
    organType: {
        type: String,
        trim: true,
        uppercase: true,
        index: true
    },
    proofValid: {
        type: Boolean,
        default: undefined,
        index: true
    },
    eligible: {
        type: Boolean,
        default: undefined,
        index: true
    },
    proofData: {
        proof: {
            type: mongoose_1.Schema.Types.Mixed,
            required: true
        },
        publicSignals: [{
                type: mongoose_1.Schema.Types.Mixed,
                required: true
            }],
        verificationKey: {
            type: mongoose_1.Schema.Types.Mixed
        }
    },
    verified: {
        type: Boolean,
        default: false,
        index: true
    },
    verifiedBy: {
        type: String,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/
    },
    verificationNotes: {
        type: String,
        trim: true,
        maxlength: 500
    },
    metadata: {
        circuitId: {
            type: String,
            trim: true
        },
        proofSystem: {
            type: String,
            enum: ['groth16', 'plonk', 'stark'],
            default: 'groth16'
        },
        constraints: {
            type: Number,
            min: 0
        }
    },
    expiresAt: {
        type: Date,
        required: true,
        index: false
    },
    verifiedAt: {
        type: Date,
        index: true
    }
}, {
    timestamps: true,
    toJSON: {
        transform: function (doc, ret) {
            delete ret.__v;
            return ret;
        }
    }
});
ZKProofSchema.index({ patientAddress: 1, proofType: 1, createdAt: -1 });
ZKProofSchema.index({ verified: 1, expiresAt: 1 });
ZKProofSchema.index({ verifiedBy: 1, verifiedAt: -1 }, { sparse: true });
ZKProofSchema.pre('save', function (next) {
    if (this.patientAddress) {
        this.patientAddress = this.patientAddress.toLowerCase();
    }
    if (this.verifiedBy) {
        this.verifiedBy = this.verifiedBy.toLowerCase();
    }
    if (this.isModified('verified') && this.verified && !this.verifiedAt) {
        this.verifiedAt = new Date();
    }
    next();
});
ZKProofSchema.methods.verify = function (doctorAddress, notes) {
    this.verified = true;
    this.verifiedBy = doctorAddress.toLowerCase();
    this.verifiedAt = new Date();
    if (notes) {
        this.verificationNotes = notes;
    }
    return this.save();
};
ZKProofSchema.methods.isExpired = function () {
    return new Date() > this.expiresAt;
};
ZKProofSchema.methods.extendExpiry = function (hours) {
    this.expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000);
    return this.save();
};
ZKProofSchema.methods.toSummary = function () {
    return {
        _id: this._id,
        patientAddress: this.patientAddress,
        proofType: this.proofType,
        verified: this.verified,
        verifiedBy: this.verifiedBy,
        metadata: this.metadata,
        createdAt: this.createdAt,
        expiresAt: this.expiresAt,
        verifiedAt: this.verifiedAt,
        isExpired: this.isExpired()
    };
};
ZKProofSchema.statics.findByPatient = function (patientAddress) {
    return this.find({ patientAddress: patientAddress.toLowerCase() })
        .sort({ createdAt: -1 });
};
ZKProofSchema.statics.findByType = function (proofType, patientAddress) {
    const query = { proofType };
    if (patientAddress) {
        query.patientAddress = patientAddress.toLowerCase();
    }
    return this.find(query).sort({ createdAt: -1 });
};
ZKProofSchema.statics.findVerifiedProofs = function (patientAddress) {
    const query = {
        verified: true,
        expiresAt: { $gt: new Date() }
    };
    if (patientAddress) {
        query.patientAddress = patientAddress.toLowerCase();
    }
    return this.find(query).sort({ verifiedAt: -1 });
};
ZKProofSchema.statics.findExpiredProofs = function () {
    return this.find({
        expiresAt: { $lt: new Date() }
    });
};
ZKProofSchema.statics.findByDoctor = function (doctorAddress) {
    return this.find({
        verifiedBy: doctorAddress.toLowerCase(),
        verified: true
    }).sort({ verifiedAt: -1 });
};
ZKProofSchema.statics.getProofStats = function () {
    return this.aggregate([
        {
            $group: {
                _id: {
                    proofType: '$proofType',
                    verified: '$verified'
                },
                count: { $sum: 1 }
            }
        }
    ]);
};
ZKProofSchema.statics.getVerificationStats = function (doctorAddress) {
    const matchStage = { verified: true };
    if (doctorAddress) {
        matchStage.verifiedBy = doctorAddress.toLowerCase();
    }
    return this.aggregate([
        { $match: matchStage },
        {
            $group: {
                _id: '$verifiedBy',
                verificationCount: { $sum: 1 },
                proofTypes: { $addToSet: '$proofType' }
            }
        }
    ]);
};
ZKProofSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
exports.ZKProof = mongoose_1.default.model('ZKProof', ZKProofSchema);
//# sourceMappingURL=ZKProof.js.map