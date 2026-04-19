import { Server as HTTPServer } from 'http';
declare class WebSocketService {
    private io;
    private connectedClients;
    initialize(httpServer: HTTPServer): void;
    private setupEventHandlers;
    notifyConsentRequest(patientAddress: string, doctorAddress: string, doctorName: string): void;
    notifyConsentGranted(doctorAddress: string, patientAddress: string, patientName: string): void;
    notifyEHRUpload(patientAddress: string, recordId: string, recordType: string): void;
    notifyZKPVerification(patientAddress: string, proofId: string, verified: boolean): void;
    notifyOrganAllocation(patientAddress: string, donorAddress: string, organType: string, allocationId: string): void;
    notifyDonorPledgeUpdate(donorAddress: string, status: string, message: string): void;
    notifyNewDonorPledge(pledgeData: any): void;
    notifyNewOrganRequest(requestData: any): void;
    notifyDonorStatusChange(donorAddress: string, status: string, message: string): void;
    broadcastAnnouncement(message: string, type: 'info' | 'warning' | 'success' | 'error'): void;
    private emitToUser;
    private emitToRole;
    getConnectedClientsCount(): number;
    isUserConnected(walletAddress: string): boolean;
    shutdown(): void;
}
export declare const websocketService: WebSocketService;
export {};
//# sourceMappingURL=websocket.d.ts.map