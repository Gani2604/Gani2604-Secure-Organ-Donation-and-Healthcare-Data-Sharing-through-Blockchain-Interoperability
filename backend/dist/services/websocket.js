"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.websocketService = void 0;
const socket_io_1 = require("socket.io");
const logger_1 = require("../utils/logger");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
class WebSocketService {
    constructor() {
        this.io = null;
        this.connectedClients = new Map();
    }
    initialize(httpServer) {
        const corsOrigin = process.env.WEBSOCKET_CORS_ORIGIN || 'http://localhost:5173';
        this.io = new socket_io_1.Server(httpServer, {
            cors: {
                origin: corsOrigin.split(','),
                methods: ['GET', 'POST'],
                credentials: true
            },
            path: '/socket.io/',
            transports: ['websocket', 'polling']
        });
        this.setupEventHandlers();
        logger_1.logger.info(`✅ WebSocket server initialized on ${httpServer.address()}`);
    }
    setupEventHandlers() {
        if (!this.io)
            return;
        this.io.on('connection', (socket) => {
            logger_1.logger.info(`🔌 Client connected: ${socket.id}`);
            socket.on('authenticate', (token) => {
                try {
                    const decoded = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET);
                    const walletAddress = decoded.walletAddress;
                    this.connectedClients.set(walletAddress, socket);
                    socket.data.walletAddress = walletAddress;
                    socket.data.role = decoded.role;
                    socket.emit('authenticated', {
                        success: true,
                        message: 'Socket authenticated',
                        walletAddress
                    });
                    logger_1.logger.info(`✅ Socket authenticated: ${walletAddress} (${decoded.role})`);
                    socket.join(`role:${decoded.role}`);
                    socket.join(`user:${walletAddress}`);
                }
                catch (error) {
                    logger_1.logger.error('Socket authentication failed:', error);
                    socket.emit('authenticated', {
                        success: false,
                        message: 'Authentication failed'
                    });
                    socket.disconnect();
                }
            });
            socket.on('disconnect', () => {
                const walletAddress = socket.data.walletAddress;
                if (walletAddress) {
                    this.connectedClients.delete(walletAddress);
                    logger_1.logger.info(`🔌 Client disconnected: ${socket.id} (${walletAddress})`);
                }
                else {
                    logger_1.logger.info(`🔌 Client disconnected: ${socket.id}`);
                }
            });
            socket.on('error', (error) => {
                logger_1.logger.error(`Socket error (${socket.id}):`, error);
            });
        });
    }
    notifyConsentRequest(patientAddress, doctorAddress, doctorName) {
        this.emitToUser(patientAddress, 'consent:request', {
            type: 'consent_request',
            message: `Dr. ${doctorName} has requested access to your medical records`,
            doctorAddress,
            doctorName,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 Consent request notification sent to ${patientAddress}`);
    }
    notifyConsentGranted(doctorAddress, patientAddress, patientName) {
        this.emitToUser(doctorAddress, 'consent:granted', {
            type: 'consent_granted',
            message: `${patientName} has granted you access to their medical records`,
            patientAddress,
            patientName,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 Consent granted notification sent to ${doctorAddress}`);
    }
    notifyEHRUpload(patientAddress, recordId, recordType) {
        this.emitToUser(patientAddress, 'ehr:uploaded', {
            type: 'ehr_uploaded',
            message: `New ${recordType} record uploaded successfully`,
            recordId,
            recordType,
            timestamp: new Date().toISOString()
        });
        this.emitToRole('DOCTOR', 'ehr:new', {
            type: 'ehr_new',
            message: `New EHR record available`,
            patientAddress,
            recordType,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 EHR upload notification sent`);
    }
    notifyZKPVerification(patientAddress, proofId, verified) {
        this.emitToUser(patientAddress, 'zkp:verified', {
            type: 'zkp_verified',
            message: verified
                ? 'Your zero-knowledge proof has been verified'
                : 'Your zero-knowledge proof verification failed',
            proofId,
            verified,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 ZKP verification notification sent to ${patientAddress}`);
    }
    notifyOrganAllocation(patientAddress, donorAddress, organType, allocationId) {
        this.emitToUser(patientAddress, 'allocation:match', {
            type: 'allocation_match',
            message: `A matching ${organType} organ has been allocated to you`,
            organType,
            allocationId,
            timestamp: new Date().toISOString()
        });
        this.emitToUser(donorAddress, 'allocation:matched', {
            type: 'allocation_matched',
            message: `Your ${organType} organ has been matched with a recipient`,
            organType,
            allocationId,
            timestamp: new Date().toISOString()
        });
        this.emitToRole('ADMIN', 'allocation:new', {
            type: 'allocation_new',
            message: `New organ allocation: ${organType}`,
            patientAddress,
            donorAddress,
            organType,
            allocationId,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 Organ allocation notifications sent`);
    }
    notifyDonorPledgeUpdate(donorAddress, status, message) {
        this.emitToUser(donorAddress, 'donor:status', {
            type: 'donor_status',
            message,
            status,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📬 Donor pledge notification sent to ${donorAddress}`);
    }
    broadcastAnnouncement(message, type) {
        this.io?.emit('system:announcement', {
            type: 'system_announcement',
            message,
            level: type,
            timestamp: new Date().toISOString()
        });
        logger_1.logger.info(`📢 System announcement broadcasted: ${message}`);
    }
    emitToUser(walletAddress, event, data) {
        if (!this.io)
            return;
        const lowerAddress = walletAddress.toLowerCase();
        this.io.to(`user:${lowerAddress}`).emit(event, data);
    }
    emitToRole(role, event, data) {
        if (!this.io)
            return;
        this.io.to(`role:${role}`).emit(event, data);
    }
    getConnectedClientsCount() {
        return this.connectedClients.size;
    }
    isUserConnected(walletAddress) {
        return this.connectedClients.has(walletAddress.toLowerCase());
    }
    shutdown() {
        if (this.io) {
            this.io.close();
            this.connectedClients.clear();
            logger_1.logger.info('🔌 WebSocket server shut down');
        }
    }
}
exports.websocketService = new WebSocketService();
//# sourceMappingURL=websocket.js.map