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
exports.OrganAllocation = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const OrganAllocationSchema = new mongoose_1.Schema({
    allocationId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    requestId: {
        type: String,
        index: true
    },
    donorPledgeId: {
        type: String,
        index: true
    },
    patientAddress: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    patientName: String,
    patientAge: Number,
    donorAddress: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    donorName: String,
    organType: {
        type: String,
        required: true,
        enum: ['heart', 'liver', 'kidney', 'lung', 'pancreas', 'intestine', 'cornea'],
        index: true
    },
    bloodType: {
        type: String,
        enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
    },
    hospitalId: String,
    hospitalName: String,
    urgencyLevel: {
        type: String,
        required: true,
        enum: ['critical', 'urgent', 'high', 'medium', 'low'],
        default: 'medium',
        index: true
    },
    compatibilityScore: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    bloodTypeMatch: {
        type: String,
        enum: ['perfect', 'compatible', 'incompatible'],
        default: 'compatible'
    },
    suggestedBy: {
        type: String,
        lowercase: true,
        index: true
    },
    suggestedByName: String,
    suggestionDate: Date,
    doctorRemarks: String,
    adminRemarks: String,
    rejectionReason: String,
    status: {
        type: String,
        required: true,
        enum: ['pending', 'approved', 'rejected', 'in-transit', 'completed', 'cancelled'],
        default: 'pending',
        index: true
    },
    allocatedAt: {
        type: Date,
        required: true,
        default: Date.now,
        index: true
    },
    approvedAt: Date,
    approvedBy: {
        type: String,
        lowercase: true
    },
    rejectedAt: Date,
    rejectedBy: {
        type: String,
        lowercase: true
    },
    scheduledSurgeryDate: Date,
    completedAt: Date,
    cancelledAt: Date,
    cancellationReason: String,
    doctorAddress: {
        type: String,
        lowercase: true,
        index: true
    },
    doctorName: String,
    notes: String,
    txHash: String
}, {
    timestamps: true
});
OrganAllocationSchema.index({ patientAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ donorAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ doctorAddress: 1, allocatedAt: -1 });
OrganAllocationSchema.index({ status: 1, urgencyLevel: -1, allocatedAt: -1 });
OrganAllocationSchema.index({ organType: 1, status: 1 });
exports.OrganAllocation = mongoose_1.default.model('OrganAllocation', OrganAllocationSchema);
//# sourceMappingURL=OrganAllocation.js.map