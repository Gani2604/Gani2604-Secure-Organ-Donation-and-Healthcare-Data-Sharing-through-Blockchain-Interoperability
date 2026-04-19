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
exports.EHRRecord = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const EHRRecordSchema = new mongoose_1.Schema({
    patientAddress: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    encryptedData: {
        type: String,
        required: true
    },
    dataHash: {
        type: String,
        required: true,
        trim: true,
        index: true
    },
    uploadedBy: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    consentedDoctors: [{
            type: String,
            lowercase: true,
            match: /^0x[a-fA-F0-9]{40}$/
        }],
    blockchainTxHash: {
        type: String,
        trim: true,
        match: /^0x[a-fA-F0-9]{64}$/
    },
    fhirData: {
        type: mongoose_1.Schema.Types.Mixed
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    description: {
        type: String,
        trim: true,
        maxlength: 1000
    },
    category: {
        type: String,
        enum: ['diagnostic', 'treatment', 'prescription', 'imaging', 'lab_results', 'general'],
        default: 'general',
        index: true
    },
    ipfsHash: {
        type: String,
        trim: true
    },
    accessLog: [{
            doctorAddress: {
                type: String,
                required: true,
                lowercase: true,
                match: /^0x[a-fA-F0-9]{40}$/
            },
            accessedAt: {
                type: Date,
                default: Date.now
            },
            purpose: {
                type: String,
                required: true,
                trim: true,
                maxlength: 200
            }
        }],
    lastAccessedAt: {
        type: Date,
        index: true
    },
    expiryDate: {
        type: Date,
        index: false
    }
}, {
    timestamps: true,
    toJSON: {
        transform: function (doc, ret) {
            delete ret.encryptedData;
            delete ret.__v;
            return ret;
        }
    }
});
EHRRecordSchema.index({ patientAddress: 1, category: 1, createdAt: -1 });
EHRRecordSchema.index({ uploadedBy: 1, createdAt: -1 });
EHRRecordSchema.index({ consentedDoctors: 1, category: 1 });
EHRRecordSchema.index({ expiryDate: 1 }, { sparse: true });
EHRRecordSchema.pre('save', function (next) {
    if (this.patientAddress) {
        this.patientAddress = this.patientAddress.toLowerCase();
    }
    if (this.uploadedBy) {
        this.uploadedBy = this.uploadedBy.toLowerCase();
    }
    if (this.consentedDoctors) {
        this.consentedDoctors = this.consentedDoctors.map(addr => addr.toLowerCase());
    }
    next();
});
EHRRecordSchema.methods.grantConsent = function (doctorAddress) {
    const lowerDoctorAddress = doctorAddress.toLowerCase();
    if (!this.consentedDoctors.includes(lowerDoctorAddress)) {
        this.consentedDoctors.push(lowerDoctorAddress);
    }
    return this.save();
};
EHRRecordSchema.methods.revokeConsent = function (doctorAddress) {
    const lowerDoctorAddress = doctorAddress.toLowerCase();
    this.consentedDoctors = this.consentedDoctors.filter(addr => addr !== lowerDoctorAddress);
    return this.save();
};
EHRRecordSchema.methods.logAccess = function (doctorAddress, purpose) {
    this.accessLog.push({
        doctorAddress: doctorAddress.toLowerCase(),
        accessedAt: new Date(),
        purpose
    });
    this.lastAccessedAt = new Date();
    return this.save();
};
EHRRecordSchema.methods.hasConsent = function (doctorAddress) {
    return this.consentedDoctors.includes(doctorAddress.toLowerCase());
};
EHRRecordSchema.methods.isExpired = function () {
    return this.expiryDate ? new Date() > this.expiryDate : false;
};
EHRRecordSchema.methods.setExpiry = function (days) {
    this.expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    return this.save();
};
EHRRecordSchema.methods.toSummary = function () {
    return {
        _id: this._id,
        patientAddress: this.patientAddress,
        title: this.title,
        description: this.description,
        category: this.category,
        uploadedBy: this.uploadedBy,
        consentedDoctors: this.consentedDoctors,
        lastAccessedAt: this.lastAccessedAt,
        createdAt: this.createdAt,
        expiryDate: this.expiryDate,
        isExpired: this.isExpired()
    };
};
EHRRecordSchema.statics.findByPatient = function (patientAddress) {
    return this.find({ patientAddress: patientAddress.toLowerCase() })
        .sort({ createdAt: -1 });
};
EHRRecordSchema.statics.findByDoctor = function (doctorAddress) {
    return this.find({
        $or: [
            { uploadedBy: doctorAddress.toLowerCase() },
            { consentedDoctors: doctorAddress.toLowerCase() }
        ]
    }).sort({ createdAt: -1 });
};
EHRRecordSchema.statics.findByCategory = function (category, patientAddress) {
    const query = { category };
    if (patientAddress) {
        query.patientAddress = patientAddress.toLowerCase();
    }
    return this.find(query).sort({ createdAt: -1 });
};
EHRRecordSchema.statics.findWithConsent = function (patientAddress, doctorAddress) {
    return this.find({
        patientAddress: patientAddress.toLowerCase(),
        consentedDoctors: doctorAddress.toLowerCase()
    }).sort({ createdAt: -1 });
};
EHRRecordSchema.statics.findExpiredRecords = function () {
    return this.find({
        expiryDate: { $lt: new Date() }
    });
};
EHRRecordSchema.statics.getAccessStats = function (patientAddress) {
    return this.aggregate([
        { $match: { patientAddress: patientAddress.toLowerCase() } },
        { $unwind: '$accessLog' },
        {
            $group: {
                _id: '$accessLog.doctorAddress',
                accessCount: { $sum: 1 },
                lastAccess: { $max: '$accessLog.accessedAt' }
            }
        }
    ]);
};
EHRRecordSchema.statics.getCategoryStats = function (patientAddress) {
    const matchStage = {};
    if (patientAddress) {
        matchStage.patientAddress = patientAddress.toLowerCase();
    }
    return this.aggregate([
        { $match: matchStage },
        {
            $group: {
                _id: '$category',
                count: { $sum: 1 }
            }
        }
    ]);
};
exports.EHRRecord = mongoose_1.default.model('EHRRecord', EHRRecordSchema);
//# sourceMappingURL=EHRRecord.js.map