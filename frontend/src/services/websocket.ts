import { io, Socket } from 'socket.io-client';

/**
 * WebSocket Service for Real-time Notifications
 */
class WebSocketService {
  private socket: Socket | null = null;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  // Keep reconnecting during local development where backend may restart often
  private maxReconnectAttempts: number = Number.POSITIVE_INFINITY;
  private listeners: Map<string, Set<Function>> = new Map();

  /**
   * Connect to WebSocket server
   */
  connect(token: string): void {
    if (this.socket?.connected) {
      console.log('🔌 WebSocket already connected');
      return;
    }

    const wsUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';
    
    // Strip "Bearer " prefix if present to get raw token
    const rawToken = token.startsWith('Bearer ') ? token.split(' ')[1] : token;
    
    // Normalize: remove quotes and trim
    const normalizedToken = rawToken.replace(/^["']|["']$/g, '').trim();

    console.debug('[WS] Attempting to authenticate socket with token:', normalizedToken ? normalizedToken.slice(0, 8) + '...' : 'NO TOKEN');

    this.socket = io(wsUrl, {
      // Prefer polling first; websocket upgrade will happen when available
      transports: ['polling', 'websocket'],
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts as any,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 10000,
      auth: {
        token: normalizedToken  // Send raw JWT token in auth handshake
      }
    });

    this.setupEventHandlers();
  }

  /**
   * Setup socket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ WebSocket connected:', this.socket?.id);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connection:established');
    });

    this.socket.on('disconnect', (reason) => {
      console.log('🔌 WebSocket disconnected:', reason);
      this.isConnected = false;
      this.emit('connection:lost', reason);
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ WebSocket connection error:', error);
      this.reconnectAttempts++;

      // Don't stop trying (backend may be temporarily down).
      // We still emit a failure signal so UI can show an offline state if it wants.
      if (this.reconnectAttempts === 5) {
        console.error('❌ WebSocket still offline after 5 attempts (will keep retrying)');
        this.emit('connection:failed');
      }
    });

    // Authentication response
    this.socket.on('authenticated', (data) => {
      if (data.success) {
        console.log('✅ WebSocket authenticated:', data.walletAddress, `(${data.role})`);
        this.emit('authenticated', data);
      } else {
        console.error('❌ WebSocket authentication failed');
        this.disconnect();
      }
    });

    // Authentication error
    this.socket.on('auth:error', (data) => {
      console.error('❌ WebSocket authentication error:', data.message);
      this.emit('auth:error', data);
    });

    // Consent notifications
    this.socket.on('consent:request', (data) => {
      console.log('📬 Consent request received:', data);
      this.emit('consent:request', data);
      this.showNotification('Consent Request', data.message, 'info');
    });

    this.socket.on('consent:granted', (data) => {
      console.log('📬 Consent granted:', data);
      this.emit('consent:granted', data);
      this.showNotification('Consent Granted', data.message, 'success');
    });

    // EHR notifications
    this.socket.on('ehr:uploaded', (data) => {
      console.log('📬 EHR uploaded:', data);
      this.emit('ehr:uploaded', data);
      this.showNotification('EHR Upload', data.message, 'success');
    });

    this.socket.on('ehr:new', (data) => {
      console.log('📬 New EHR available:', data);
      this.emit('ehr:new', data);
    });

    // ZKP notifications
    this.socket.on('zkp:verified', (data) => {
      console.log('📬 ZKP verified:', data);
      this.emit('zkp:verified', data);
      this.showNotification(
        'Proof Verification',
        data.message,
        data.verified ? 'success' : 'error'
      );
    });

    // Organ allocation notifications
    this.socket.on('allocation:match', (data) => {
      console.log('📬 Organ allocation match:', data);
      this.emit('allocation:match', data);
      this.showNotification('Organ Match Found!', data.message, 'success');
    });

    this.socket.on('allocation:matched', (data) => {
      console.log('📬 Your organ matched:', data);
      this.emit('allocation:matched', data);
      this.showNotification('Organ Matched', data.message, 'success');
    });

    this.socket.on('allocation:new', (data) => {
      console.log('📬 New allocation:', data);
      this.emit('allocation:new', data);
    });

    // Donor pledge notifications
    this.socket.on('donor:status', (data) => {
      console.log('📬 Donor status update:', data);
      this.emit('donor:status', data);
      this.showNotification('Donor Pledge', data.message, 'info');
    });

    // System announcements
    this.socket.on('system:announcement', (data) => {
      console.log('📢 System announcement:', data);
      this.emit('system:announcement', data);
      this.showNotification('System Announcement', data.message, data.level);
    });
  }

  /**
   * Add event listener
   */
  on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)?.add(callback);
  }

  /**
   * Remove event listener
   */
  off(event: string, callback: Function): void {
    this.listeners.get(event)?.delete(callback);
  }

  /**
   * Emit event to listeners
   */
  private emit(event: string, data?: any): void {
    this.listeners.get(event)?.forEach(callback => callback(data));
  }

  /**
   * Show browser notification
   */
  private showNotification(
    title: string,
    message: string,
    type: 'info' | 'success' | 'warning' | 'error'
  ): void {
    // Check if browser supports notifications
    if ('Notification' in window && Notification.permission === 'granted') {
      const notification = new Notification(title, {
        body: message,
        icon: '/logo.png',
        badge: '/logo.png',
        tag: `medlink-${type}`,
        requireInteraction: type === 'error'
      });

      notification.onclick = () => {
        window.focus();
        notification.close();
      };

      // Auto close after 5 seconds for non-error notifications
      if (type !== 'error') {
        setTimeout(() => notification.close(), 5000);
      }
    }
  }

  /**
   * Request notification permission
   */
  static async requestNotificationPermission(): Promise<NotificationPermission> {
    if ('Notification' in window) {
      return await Notification.requestPermission();
    }
    return 'denied';
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      console.log('🔌 WebSocket disconnected');
    }
  }

  /**
   * Check if connected
   */
  connected(): boolean {
    return this.isConnected && this.socket?.connected === true;
  }

  /**
   * Reconnect to WebSocket server
   */
  reconnect(token: string): void {
    this.disconnect();
    this.reconnectAttempts = 0;
    this.connect(token);
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();
