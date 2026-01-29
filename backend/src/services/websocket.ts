import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { logger } from '../utils/logger';
import jwt from 'jsonwebtoken';

/**
 * WebSocket Service for Real-time Notifications
 * Handles real-time updates for:
 * - Consent requests/grants
 * - EHR record uploads
 * - ZKP verifications
 * - Organ allocation updates
 * - Donor pledge status changes
 */
class WebSocketService {
  private io: SocketIOServer | null = null;
  private connectedClients: Map<string, Socket> = new Map();

  /**
   * Initialize WebSocket server
   */
  initialize(httpServer: HTTPServer): void {
    const corsOrigin = process.env.WEBSOCKET_CORS_ORIGIN || 'http://localhost:3000';
    
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: corsOrigin.split(','),
        methods: ['GET', 'POST'],
        credentials: true
      },
      path: '/socket.io/',
      transports: ['websocket', 'polling']
    });

    // Add socket authentication middleware
    this.io.use((socket, next) => {
      try {
        // Get token from multiple sources (in order of priority)
        let token = socket.handshake.auth?.token || 
                   socket.handshake.headers.authorization || 
                   socket.handshake.query?.token;
        
        console.info('[WS] Socket connection attempt from:', socket.handshake.address);
        console.info('[WS] Token parse attempt:', token ? `"${String(token).slice(0, 12)}..."` : 'NO TOKEN');
        
        if (!token) {
          console.warn('[WS] No token provided in socket handshake');
          socket.emit('auth:error', { 
            message: 'No token provided', 
            reason: 'token_missing',
            code: 'AUTH_NO_TOKEN'
          });
          return next(new Error('unauthorized: No token provided'));
        }
        
        // NORMALIZATION: Convert to string and strip quotes/whitespace
        token = String(token).replace(/^["']|["']$/g, '').trim();
        
        // NORMALIZATION: Strip "Bearer " prefix (case-insensitive)
        if (/^Bearer\s+/i.test(token)) {
          console.info('[WS] Stripped Bearer prefix');
          token = token.split(/\s+/)[1];
        }
        
        // NORMALIZATION: Strip metamask prefix if present
        if (/^metamask[:\s]?/i.test(token)) {
          console.info('[WS] Stripped metamask prefix from token');
          token = token.replace(/^metamask[:\s]?/i, '');
        }
        
        console.info('[WS] Normalized token starts with:', token.slice(0, 8) + '...');
        
        // Verify JWT
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
        
        // Attach user info to socket
        socket.data.user = {
          walletAddress: decoded.walletAddress,
          role: decoded.role
        };
        
        console.info(`[WS] ✅ Socket authenticated: ${decoded.walletAddress} (${decoded.role})`);
        next();
        
      } catch (error: any) {
        console.error('[WS] Socket authentication failed:', error.message);
        
        // Emit error to client before disconnecting
        socket.emit('auth:error', { 
          message: 'Invalid token',
          reason: error.message || 'jwt_verification_failed',
          code: 'AUTH_INVALID_TOKEN'
        });
        
        next(new Error(`unauthorized: ${error.message}`));
      }
    });

    this.setupEventHandlers();
    logger.info(`✅ WebSocket server initialized on ${httpServer.address()}`);
  }

  /**
   * Setup socket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.io) return;

    this.io.on('connection', (socket: Socket) => {
      const user = socket.data.user;
      logger.info(`🔌 Client connected: ${socket.id} (${user?.walletAddress || 'unknown'}) [${user?.role || 'unknown'}]`);

      // Store authenticated socket
      if (user?.walletAddress) {
        this.connectedClients.set(user.walletAddress, socket);
        
        // Join rooms based on role and wallet
        socket.join(`role:${user.role}`);
        socket.join(`user:${user.walletAddress}`);
        
        // Emit success to client
        socket.emit('authenticated', {
          success: true,
          message: 'WebSocket authenticated',
          walletAddress: user.walletAddress,
          role: user.role
        });
      }

      // Legacy authenticate event handler (for backwards compatibility)
      socket.on('authenticate', (token: string) => {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
          const walletAddress = decoded.walletAddress;
          
          // Update socket data
          socket.data.user = {
            walletAddress: decoded.walletAddress,
            role: decoded.role
          };
          
          // Store socket with wallet address
          this.connectedClients.set(walletAddress, socket);
          
          socket.emit('authenticated', { 
            success: true, 
            message: 'Socket authenticated',
            walletAddress,
            role: decoded.role
          });
          
          logger.info(`✅ Socket authenticated via event: ${walletAddress} (${decoded.role})`);
          
          // Join room based on role
          socket.join(`role:${decoded.role}`);
          socket.join(`user:${walletAddress}`);
          
        } catch (error: any) {
          logger.error('Socket authentication failed:', error.message);
          socket.emit('authenticated', { 
            success: false, 
            message: `Authentication failed: ${error.message}` 
          });
          socket.emit('auth:error', {
            message: error.message,
            reason: 'jwt_invalid'
          });
          socket.disconnect();
        }
      });

      // Handle client disconnection
      socket.on('disconnect', (reason) => {
        const walletAddress = socket.data.user?.walletAddress;
        if (walletAddress) {
          this.connectedClients.delete(walletAddress);
          logger.info(`🔌 Client disconnected: ${socket.id} (${walletAddress}) - Reason: ${reason}`);
        } else {
          logger.info(`🔌 Client disconnected: ${socket.id} - Reason: ${reason}`);
        }
      });

      // Handle errors
      socket.on('error', (error) => {
        logger.error(`Socket error (${socket.id}):`, error);
      });
    });
  }

  /**
   * Notify user about consent request
   */
  notifyConsentRequest(patientAddress: string, doctorAddress: string, doctorName: string): void {
    this.emitToUser(patientAddress, 'consent:request', {
      type: 'consent_request',
      message: `Dr. ${doctorName} has requested access to your medical records`,
      doctorAddress,
      doctorName,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 Consent request notification sent to ${patientAddress}`);
  }

  /**
   * Notify doctor about consent grant
   */
  notifyConsentGranted(doctorAddress: string, patientAddress: string, patientName: string): void {
    this.emitToUser(doctorAddress, 'consent:granted', {
      type: 'consent_granted',
      message: `${patientName} has granted you access to their medical records`,
      patientAddress,
      patientName,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 Consent granted notification sent to ${doctorAddress}`);
  }

  /**
   * Notify about EHR record upload
   */
  notifyEHRUpload(patientAddress: string, recordId: string, recordType: string): void {
    this.emitToUser(patientAddress, 'ehr:uploaded', {
      type: 'ehr_uploaded',
      message: `New ${recordType} record uploaded successfully`,
      recordId,
      recordType,
      timestamp: new Date().toISOString()
    });

    // Also notify all doctors with consent
    this.emitToRole('DOCTOR', 'ehr:new', {
      type: 'ehr_new',
      message: `New EHR record available`,
      patientAddress,
      recordType,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 EHR upload notification sent`);
  }

  /**
   * Notify about ZKP verification
   */
  notifyZKPVerification(patientAddress: string, proofId: string, verified: boolean): void {
    this.emitToUser(patientAddress, 'zkp:verified', {
      type: 'zkp_verified',
      message: verified 
        ? 'Your zero-knowledge proof has been verified' 
        : 'Your zero-knowledge proof verification failed',
      proofId,
      verified,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 ZKP verification notification sent to ${patientAddress}`);
  }

  /**
   * Notify about organ allocation
   */
  notifyOrganAllocation(
    patientAddress: string, 
    donorAddress: string, 
    organType: string,
    allocationId: string
  ): void {
    // Notify patient
    this.emitToUser(patientAddress, 'allocation:match', {
      type: 'allocation_match',
      message: `A matching ${organType} organ has been allocated to you`,
      organType,
      allocationId,
      timestamp: new Date().toISOString()
    });

    // Notify donor
    this.emitToUser(donorAddress, 'allocation:matched', {
      type: 'allocation_matched',
      message: `Your ${organType} organ has been matched with a recipient`,
      organType,
      allocationId,
      timestamp: new Date().toISOString()
    });

    // Notify all admins
    this.emitToRole('ADMIN', 'allocation:new', {
      type: 'allocation_new',
      message: `New organ allocation: ${organType}`,
      patientAddress,
      donorAddress,
      organType,
      allocationId,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 Organ allocation notifications sent`);
  }

  /**
   * Notify about donor pledge status change
   */
  notifyDonorPledgeUpdate(donorAddress: string, status: string, message: string): void {
    this.emitToUser(donorAddress, 'donor:status', {
      type: 'donor_status',
      message,
      status,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 Donor pledge notification sent to ${donorAddress}`);
  }

  /**
   * Notify admins about new pending donor pledge
   */
  notifyNewDonorPledge(pledgeData: any): void {
    this.emitToRole('ADMIN', 'admin:new-pledge', {
      type: 'new_pledge',
      message: `New donor pledge from ${pledgeData.name}`,
      ...pledgeData,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 New donor pledge notification sent to admins`);
  }

  /**
   * Notify admins about new pending organ request
   */
  notifyNewOrganRequest(requestData: any): void {
    this.emitToRole('ADMIN', 'admin:new-request', {
      type: 'new_request',
      message: `New organ request for ${requestData.organType}`,
      ...requestData,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📬 New organ request notification sent to admins`);
  }

  /**
   * Notify donor about status change (approved/rejected)
   */
  notifyDonorStatusChange(donorAddress: string, status: string, message: string): void {
    if (!this.io) {
      logger.warn('⚠️ WebSocket not initialized, cannot send donor status change notification');
      return;
    }

    // Iterate through all connected clients to find the donor
    this.connectedClients.forEach((socket, socketId) => {
      const user = socket.data.user;
      if (user && user.walletAddress.toLowerCase() === donorAddress.toLowerCase()) {
        socket.emit('donor:status-change', {
          type: 'status_change',
          status,
          message,
          timestamp: new Date().toISOString()
        });
        logger.info(`📬 Status change notification sent to donor ${donorAddress}: ${status}`);
      }
    });
  }

  /**
   * Broadcast system announcement to all connected users
   */
  broadcastAnnouncement(message: string, type: 'info' | 'warning' | 'success' | 'error'): void {
    this.io?.emit('system:announcement', {
      type: 'system_announcement',
      message,
      level: type,
      timestamp: new Date().toISOString()
    });
    
    logger.info(`📢 System announcement broadcasted: ${message}`);
  }

  /**
   * Emit event to specific user
   */
  private emitToUser(walletAddress: string, event: string, data: any): void {
    if (!this.io) return;
    
    const lowerAddress = walletAddress.toLowerCase();
    this.io.to(`user:${lowerAddress}`).emit(event, data);
  }

  /**
   * Emit event to all users with specific role
   */
  private emitToRole(role: string, event: string, data: any): void {
    if (!this.io) return;
    
    this.io.to(`role:${role}`).emit(event, data);
  }

  /**
   * Get connected clients count
   */
  getConnectedClientsCount(): number {
    return this.connectedClients.size;
  }

  /**
   * Check if user is connected
   */
  isUserConnected(walletAddress: string): boolean {
    return this.connectedClients.has(walletAddress.toLowerCase());
  }

  /**
   * Graceful shutdown
   */
  shutdown(): void {
    if (this.io) {
      this.io.close();
      this.connectedClients.clear();
      logger.info('🔌 WebSocket server shut down');
    }
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();
