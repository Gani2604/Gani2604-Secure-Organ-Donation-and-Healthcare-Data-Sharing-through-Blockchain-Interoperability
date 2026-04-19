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
exports.Notification = exports.NotificationPriority = exports.NotificationType = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var NotificationType;
(function (NotificationType) {
    NotificationType["ORGAN_MATCH"] = "ORGAN_MATCH";
    NotificationType["REQUEST_STATUS"] = "REQUEST_STATUS";
    NotificationType["CONSENT_GRANTED"] = "CONSENT_GRANTED";
    NotificationType["CONSENT_REVOKED"] = "CONSENT_REVOKED";
    NotificationType["EHR_ACCESS"] = "EHR_ACCESS";
    NotificationType["DONOR_PLEDGE"] = "DONOR_PLEDGE";
    NotificationType["SYSTEM_ANNOUNCEMENT"] = "SYSTEM_ANNOUNCEMENT";
    NotificationType["REMINDER"] = "REMINDER";
})(NotificationType || (exports.NotificationType = NotificationType = {}));
var NotificationPriority;
(function (NotificationPriority) {
    NotificationPriority["LOW"] = "LOW";
    NotificationPriority["MEDIUM"] = "MEDIUM";
    NotificationPriority["HIGH"] = "HIGH";
    NotificationPriority["URGENT"] = "URGENT";
})(NotificationPriority || (exports.NotificationPriority = NotificationPriority = {}));
const NotificationSchema = new mongoose_1.Schema({
    recipientAddress: {
        type: String,
        required: true,
        lowercase: true,
        match: /^0x[a-fA-F0-9]{40}$/,
        index: true
    },
    type: {
        type: String,
        enum: Object.values(NotificationType),
        required: true,
        index: true
    },
    priority: {
        type: String,
        enum: Object.values(NotificationPriority),
        default: NotificationPriority.MEDIUM,
        index: true
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 200
    },
    message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },
    data: {
        type: mongoose_1.Schema.Types.Mixed,
        default: {}
    },
    read: {
        type: Boolean,
        default: false,
        index: true
    },
    actionUrl: {
        type: String,
        trim: true
    },
    actionLabel: {
        type: String,
        trim: true,
        maxlength: 50
    },
    expiresAt: {
        type: Date,
        index: false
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
NotificationSchema.index({ recipientAddress: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ recipientAddress: 1, type: 1 });
NotificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
NotificationSchema.statics.findByRecipient = function (recipientAddress, unreadOnly = false) {
    const query = { recipientAddress: recipientAddress.toLowerCase() };
    if (unreadOnly) {
        query.read = false;
    }
    return this.find(query).sort({ createdAt: -1 });
};
NotificationSchema.statics.markAsRead = async function (notificationId) {
    return this.findByIdAndUpdate(notificationId, { read: true }, { new: true });
};
NotificationSchema.statics.markAllAsRead = async function (recipientAddress) {
    return this.updateMany({ recipientAddress: recipientAddress.toLowerCase(), read: false }, { read: true });
};
NotificationSchema.statics.deleteOldNotifications = async function (daysOld = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    return this.deleteMany({
        createdAt: { $lt: cutoffDate },
        read: true
    });
};
exports.Notification = mongoose_1.default.model('Notification', NotificationSchema);
//# sourceMappingURL=Notification.js.map