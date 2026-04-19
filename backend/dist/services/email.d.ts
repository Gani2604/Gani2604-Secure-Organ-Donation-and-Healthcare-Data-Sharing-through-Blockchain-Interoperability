declare class EmailService {
    private transporter;
    private isConfigured;
    private warnedNotConfigured;
    private warnedInitFailure;
    private isBlockedRecipient;
    initialize(): void;
    private verifyConnection;
    private sendEmail;
    sendConsentRequestEmail(patientEmail: string, patientName: string, doctorName: string, hospitalName: string): Promise<boolean>;
    sendConsentGrantedEmail(doctorEmail: string, doctorName: string, patientName: string): Promise<boolean>;
    sendZKPVerificationEmail(patientEmail: string, patientName: string, proofValid: boolean, eligible: boolean, organType: string): Promise<boolean>;
    sendZKPRequestSubmittedEmail(patientEmail: string, patientName: string, organType: string): Promise<boolean>;
    sendOrganAllocationEmail(patientEmail: string, patientName: string, organType: string, hospitalName: string): Promise<boolean>;
    sendCustomEmail(to: string, subject: string, html: string, text?: string): Promise<boolean>;
    isEnabled(): boolean;
}
export declare const emailService: EmailService;
export {};
//# sourceMappingURL=email.d.ts.map