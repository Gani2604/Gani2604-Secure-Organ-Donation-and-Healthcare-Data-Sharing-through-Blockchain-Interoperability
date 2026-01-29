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
exports.DoctorNote = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const DoctorNoteSchema = new mongoose_1.Schema({
    noteId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    doctorAddress: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    doctorName: String,
    patientAddress: {
        type: String,
        required: true,
        lowercase: true,
        index: true
    },
    patientName: String,
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    content: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ['general', 'diagnosis', 'treatment', 'follow-up', 'consultation', 'emergency', 'other'],
        default: 'general',
        index: true
    },
    priority: {
        type: String,
        required: true,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium',
        index: true
    },
    isPrivate: {
        type: Boolean,
        default: false
    },
    tags: [String],
    attachments: [{
            filename: String,
            url: String,
            fileType: String,
            uploadedAt: Date
        }],
    relatedRecordId: String,
    relatedRecordType: {
        type: String,
        enum: ['ehr', 'zkp', 'allocation', 'consent']
    }
}, {
    timestamps: true
});
DoctorNoteSchema.index({ doctorAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ patientAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ doctorAddress: 1, patientAddress: 1, createdAt: -1 });
DoctorNoteSchema.index({ category: 1, priority: -1 });
DoctorNoteSchema.index({ tags: 1 });
exports.DoctorNote = mongoose_1.default.model('DoctorNote', DoctorNoteSchema);
//# sourceMappingURL=DoctorNote.js.map