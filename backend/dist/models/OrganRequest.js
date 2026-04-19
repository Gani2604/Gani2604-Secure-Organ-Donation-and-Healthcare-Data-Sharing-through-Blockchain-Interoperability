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
exports.OrganRequest = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const constants_1 = require("../config/constants");
const OrganRequestSchema = new mongoose_1.Schema({
    patientAddress: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    patientName: {
        type: String,
        trim: true
    },
    age: {
        type: Number,
        min: 0,
        max: 150
    },
    contactPhone: {
        type: String,
        trim: true
    },
    organType: {
        type: Number,
        enum: Object.values(constants_1.OrganType).filter(v => typeof v === 'number'),
        required: true,
        index: true
    },
    urgency: {
        type: Number,
        enum: Object.values(constants_1.UrgencyLevel).filter(v => typeof v === 'number'),
        required: true,
        index: true
    },
    bloodType: {
        type: Number,
        enum: Object.values(constants_1.BloodType).filter(v => typeof v === 'number'),
        required: true,
        index: true
    },
    medicalReport: {
        type: String,
        required: true
    },
    medicalReportHash: {
        type: String,
        required: true,
        trim: true
    },
    matchedDonorId: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'DonorPledge',
        index: true
    },
    excludedDonorPledgeIds: {
        type: [mongoose_1.Schema.Types.ObjectId],
        ref: 'DonorPledge',
        default: []
    },
    excludedDonorAddresses: {
        type: [String],
        default: [],
        lowercase: true
    },
    blockchainTxHash: {
        type: String,
        trim: true,
        match: /^0x[a-fA-F0-9]{64}$/
    },
    status: {
        type: String,
        enum: Object.values(constants_1.RequestStatus),
        default: constants_1.RequestStatus.PENDING,
        index: true
    },
    priority: {
        type: Number,
        default: 0,
        index: true
    },
    hospitalId: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    doctorNotes: {
        type: String,
        trim: true,
        maxlength: 2000
    },
    estimatedWaitTime: {
        type: Number,
        min: 0
    },
    matchedAt: {
        type: Date,
        index: true
    },
    completedAt: {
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
OrganRequestSchema.index({ status: 1, urgency: 1, createdAt: 1 });
OrganRequestSchema.index({ organType: 1, bloodType: 1, status: 1 });
OrganRequestSchema.index({ hospitalId: 1, status: 1 });
OrganRequestSchema.index({ priority: -1, createdAt: 1 });
OrganRequestSchema.index({ patientAddress: 1, status: 1 });
OrganRequestSchema.index({ status: 1, excludedDonorPledgeIds: 1 });
OrganRequestSchema.pre('save', function (next) {
    if (this.patientAddress) {
        this.patientAddress = this.patientAddress.toLowerCase();
    }
    this.calculatePriority();
    if (this.isModified('status')) {
        if (this.status === constants_1.RequestStatus.MATCHED && !this.matchedAt) {
            this.matchedAt = new Date();
        }
        else if (this.status === constants_1.RequestStatus.COMPLETED && !this.completedAt) {
            this.completedAt = new Date();
        }
    }
    next();
});
OrganRequestSchema.methods.calculatePriority = function () {
    const urgencyWeight = {
        [constants_1.UrgencyLevel.LOW]: 1,
        [constants_1.UrgencyLevel.MEDIUM]: 2,
        [constants_1.UrgencyLevel.HIGH]: 3,
        [constants_1.UrgencyLevel.CRITICAL]: 4
    };
    const daysSinceCreated = this.createdAt ?
        Math.floor((Date.now() - this.createdAt.getTime()) / (1000 * 60 * 60 * 24)) : 0;
    this.priority = (urgencyWeight[this.urgency] * 1000) + daysSinceCreated;
    return this.priority;
};
OrganRequestSchema.methods.matchWithDonor = function (donorId, txHash) {
    this.matchedDonorId = donorId;
    this.status = constants_1.RequestStatus.MATCHED;
    this.matchedAt = new Date();
    this.blockchainTxHash = txHash;
    return this.save();
};
OrganRequestSchema.methods.complete = function () {
    this.status = constants_1.RequestStatus.COMPLETED;
    this.completedAt = new Date();
    return this.save();
};
OrganRequestSchema.methods.cancel = function (reason) {
    this.status = constants_1.RequestStatus.CANCELLED;
    if (reason) {
        this.doctorNotes = (this.doctorNotes || '') + `\nCancelled: ${reason}`;
    }
    return this.save();
};
OrganRequestSchema.methods.updateWaitTime = function (days) {
    this.estimatedWaitTime = days;
    return this.save();
};
OrganRequestSchema.methods.toSummary = function () {
    return {
        _id: this._id,
        patientAddress: this.patientAddress,
        organType: this.organType,
        urgency: this.urgency,
        bloodType: this.bloodType,
        status: this.status,
        priority: this.priority,
        hospitalId: this.hospitalId,
        estimatedWaitTime: this.estimatedWaitTime,
        createdAt: this.createdAt,
        matchedAt: this.matchedAt,
        completedAt: this.completedAt
    };
};
OrganRequestSchema.statics.findByStatus = function (status) {
    return this.find({ status });
};
OrganRequestSchema.statics.findByOrganType = function (organType, status) {
    const query = { organType };
    if (status) {
        query.status = status;
    }
    return this.find(query);
};
OrganRequestSchema.statics.findByUrgency = function (urgency, status) {
    const query = { urgency };
    if (status) {
        query.status = status;
    }
    return this.find(query).sort({ priority: -1, createdAt: 1 });
};
OrganRequestSchema.statics.findByHospital = function (hospitalId, status) {
    const query = { hospitalId };
    if (status) {
        query.status = status;
    }
    return this.find(query);
};
OrganRequestSchema.statics.findPendingByPriority = function () {
    return this.find({ status: constants_1.RequestStatus.PENDING })
        .sort({ priority: -1, createdAt: 1 });
};
OrganRequestSchema.statics.findCompatibleRequests = function (bloodType, organType) {
    return this.find({
        bloodType,
        organType,
        status: constants_1.RequestStatus.PENDING
    }).sort({ priority: -1, createdAt: 1 });
};
OrganRequestSchema.statics.getStatsByStatus = function () {
    return this.aggregate([
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 }
            }
        }
    ]);
};
OrganRequestSchema.statics.getStatsByOrganType = function () {
    return this.aggregate([
        {
            $group: {
                _id: '$organType',
                count: { $sum: 1 }
            }
        }
    ]);
};
OrganRequestSchema.statics.getAverageWaitTime = function (organType) {
    const matchStage = {
        status: constants_1.RequestStatus.MATCHED,
        createdAt: { $exists: true },
        matchedAt: { $exists: true }
    };
    if (organType !== undefined) {
        matchStage.organType = organType;
    }
    return this.aggregate([
        { $match: matchStage },
        {
            $project: {
                waitDays: {
                    $divide: [
                        { $subtract: ['$matchedAt', '$createdAt'] },
                        1000 * 60 * 60 * 24
                    ]
                }
            }
        },
        {
            $group: {
                _id: null,
                averageWaitDays: { $avg: '$waitDays' }
            }
        }
    ]);
};
exports.OrganRequest = mongoose_1.default.model('OrganRequest', OrganRequestSchema);
//# sourceMappingURL=OrganRequest.js.map