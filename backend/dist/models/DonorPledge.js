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
exports.DonorPledge = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../config/constants");
const DonorPledgeSchema = new mongoose_1.Schema({
    donorAddress: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    registeredBy: {
        type: String,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    relation: {
        type: String,
        enum: ['self', 'spouse', 'child', 'parent', 'sibling', 'other'],
        default: 'self'
    },
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 50
    },
    age: {
        type: Number,
        required: true,
        min: 18,
        max: 80
    },
    bloodType: {
        type: Number,
        enum: Object.values(constants_1.BloodType).filter(v => typeof v === 'number'),
        required: true,
        index: true
    },
    organs: [{
            type: Number,
            enum: Object.values(constants_1.OrganType).filter(v => typeof v === 'number'),
            required: true
        }],
    medicalHistoryHash: {
        type: String,
        required: true,
        trim: true
    },
    blockchainTxHash: {
        type: String,
        trim: true,
        match: /^0x[a-fA-F0-9]{64}$/
    },
    status: {
        type: String,
        enum: Object.values(constants_1.DonorStatus),
        default: constants_1.DonorStatus.PENDING,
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
        maxlength: 1000
    },
    contactInfo: {
        type: String,
        required: true,
        trim: true
    },
    emergencyContact: {
        name: {
            type: String,
            trim: true
        },
        phone: {
            type: String,
            trim: true,
            match: /^\+?[\d\s\-\(\)]+$/
        },
        relation: {
            type: String,
            trim: true
        }
    },
    consentDocument: {
        type: String,
        trim: true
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
DonorPledgeSchema.index({ status: 1, bloodType: 1 });
DonorPledgeSchema.index({ status: 1, organs: 1 });
DonorPledgeSchema.index({ verifiedBy: 1, verifiedAt: 1 });
DonorPledgeSchema.index({ createdAt: 1, status: 1 });
DonorPledgeSchema.pre('save', function (next) {
    if (this.donorAddress) {
        this.donorAddress = this.donorAddress.toLowerCase();
    }
    if (this.verifiedBy) {
        this.verifiedBy = this.verifiedBy.toLowerCase();
    }
    if (this.isModified('status') && this.status === constants_1.DonorStatus.VERIFIED && !this.verifiedAt) {
        this.verifiedAt = new Date();
    }
    next();
});
DonorPledgeSchema.statics.findByStatus = function (status) {
    return this.find({ status });
};
DonorPledgeSchema.statics.findByBloodType = function (bloodType, status) {
    const query = { bloodType };
    if (status) {
        query.status = status;
    }
    return this.find(query);
};
DonorPledgeSchema.statics.findByOrganType = function (organType, status) {
    const query = { organs: organType };
    if (status) {
        query.status = status;
    }
    return this.find(query);
};
DonorPledgeSchema.statics.findCompatibleDonors = function (bloodType, organType) {
    return this.find({
        bloodType,
        organs: organType,
        status: constants_1.DonorStatus.ACTIVE
    });
};
DonorPledgeSchema.statics.getStatsByStatus = function () {
    return this.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 }
            }
        }
    ]);
};
DonorPledgeSchema.statics.getStatsByBloodType = function () {
    return this.aggregate([
        {
            $group: {
                _id: '$bloodType',
                count: { $sum: 1 }
            }
        }
    ]);
};
DonorPledgeSchema.methods.verify = function (adminAddress, notes) {
    this.status = constants_1.DonorStatus.VERIFIED;
    this.verifiedBy = adminAddress.toLowerCase();
    this.verifiedAt = new Date();
    if (notes) {
        this.verificationNotes = notes;
    }
    return this.save();
};
DonorPledgeSchema.methods.activate = function (txHash) {
    this.status = constants_1.DonorStatus.ACTIVE;
    this.blockchainTxHash = txHash;
    return this.save();
};
DonorPledgeSchema.methods.revoke = function () {
    this.status = constants_1.DonorStatus.REVOKED;
    return this.save();
};
DonorPledgeSchema.methods.toSummary = function () {
    return {
        _id: this._id,
        donorAddress: this.donorAddress,
        name: this.name,
        age: this.age,
        bloodType: this.bloodType,
        organs: this.organs,
        status: this.status,
        verifiedAt: this.verifiedAt,
        createdAt: this.createdAt
    };
};
exports.DonorPledge = mongoose_1.default.model('DonorPledge', DonorPledgeSchema);
//# sourceMappingURL=DonorPledge.js.map