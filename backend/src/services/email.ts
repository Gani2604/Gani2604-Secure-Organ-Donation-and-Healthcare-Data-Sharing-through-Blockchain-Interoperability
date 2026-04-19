import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

/**
 * Email Service for Sending Notifications
 * Uses Nodemailer with Gmail SMTP
 */
class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private isConfigured: boolean = false;
  private warnedNotConfigured: boolean = false;
  private warnedInitFailure: boolean = false;

  private isBlockedRecipient(email: string): boolean {
    const normalized = String(email || '').trim().toLowerCase();
    const atIndex = normalized.lastIndexOf('@');
    if (atIndex <= 0 || atIndex === normalized.length - 1) return true;

    const domain = normalized.slice(atIndex + 1);
    // Block reserved/testing TLDs to avoid confusing bounce emails.
    return (
      domain.endsWith('.test') ||
      domain.endsWith('.invalid') ||
      domain.endsWith('.example') ||
      domain.endsWith('.localhost')
    );
  }

  /**
   * Initialize email transporter
   */
  initialize(): void {
    try {
      const emailEnabled = String(process.env.EMAIL_ENABLED ?? 'true').toLowerCase() !== 'false';
      if (!emailEnabled) {
        logger.info('📧 Email service disabled via EMAIL_ENABLED=false');
        this.transporter = null;
        this.isConfigured = false;
        return;
      }

      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = parseInt(process.env.SMTP_PORT || '587');
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;
      const emailFrom = process.env.EMAIL_FROM;

      if (!smtpHost || !smtpUser || !smtpPass || !emailFrom) {
        logger.warn('⚠️ Email service not configured - missing SMTP credentials');
        logger.warn('ℹ️ Set SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/EMAIL_FROM or disable via EMAIL_ENABLED=false');
        return;
      }

      this.transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465, // true for 465, false for other ports
        auth: {
          user: smtpUser,
          pass: smtpPass
        },
        tls: {
          rejectUnauthorized: false // Allow self-signed certificates
        }
      });

      // Verify connection (non-blocking). We only mark configured once verify succeeds.
      this.isConfigured = false;
      this.warnedNotConfigured = false;
      logger.info('📧 Email service initialized (verifying SMTP...)');
      this.verifyConnection();
    } catch (error) {
      logger.error('❌ Failed to initialize email service:', error);
    }
  }

  /**
   * Verify SMTP connection
   */
  private async verifyConnection(): Promise<void> {
    if (!this.transporter) return;

    try {
      await this.transporter.verify();
      this.isConfigured = true;
      logger.info('✅ SMTP connection verified');
    } catch (error) {
      this.isConfigured = false;

      // Common case: Gmail/SMTP auth failure (535 5.7.8). This is config, not a code bug.
      const err: any = error;
      const responseCode = err?.responseCode;
      const code = err?.code;
      const message = String(err?.message || '');
      const response = String(err?.response || '');

      const isAuthFailure =
        responseCode === 535 ||
        code === 'EAUTH' ||
        message.includes('Username and Password not accepted') ||
        response.includes('5.7.8');

      const isDev = (process.env.NODE_ENV || 'development') !== 'production';

      if (isAuthFailure) {
        logger.warn('⚠️ SMTP auth failed (535). Emails will be disabled.');
        logger.warn('ℹ️ Fix: if using Gmail, enable 2-Step Verification and use an App Password as SMTP_PASS (NOT your normal password).');
        logger.warn('ℹ️ Also confirm SMTP_USER is the full email address, SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, EMAIL_FROM matches the sender.');
      } else if (isDev) {
        // In dev, don’t spam stack traces for email misconfig.
        if (!this.warnedInitFailure) {
          logger.warn(`⚠️ SMTP connection failed; emails disabled. (${message || response || 'unknown error'})`);
          this.warnedInitFailure = true;
        }
      } else {
        logger.error('❌ SMTP connection failed:', error);
      }

      this.isConfigured = false;
      // Prevent repeated send attempts from throwing deep inside nodemailer.
      this.transporter = null;
    }
  }

  /**
   * Send email
   */
  private async sendEmail(
    to: string,
    subject: string,
    html: string,
    text?: string
  ): Promise<boolean> {
    const recipients = String(to || '')
      .split(/[;,]/g)
      .map(r => r.trim())
      .filter(Boolean);

    const deliverableRecipients = recipients.filter(r => !this.isBlockedRecipient(r));
    if (deliverableRecipients.length === 0) {
      if (recipients.length > 0) {
        logger.warn(`⚠️ Skipping email to non-deliverable recipient(s): ${recipients.join(', ')}`);
      }
      return false;
    }

    if (!this.isConfigured || !this.transporter) {
      if (!this.warnedNotConfigured) {
        logger.warn('⚠️ Email service not configured - skipping emails');
        logger.warn('ℹ️ Set EMAIL_ENABLED=false to silence this in dev.');
        this.warnedNotConfigured = true;
      }
      return false;
    }

    try {
      const emailFrom = process.env.EMAIL_FROM;
      const from = emailFrom && emailFrom.includes('<')
        ? emailFrom
        : `"MedLink Healthcare" <${emailFrom}>`;

      const info = await this.transporter.sendMail({
        from,
        to: deliverableRecipients.join(', '),
        subject,
        text: text || subject,
        html
      });

      logger.info(`✅ Email sent to ${deliverableRecipients.join(', ')}: ${info.messageId}`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to send email to ${deliverableRecipients.join(', ')}:`, error);
      return false;
    }
  }

  /**
   * Send consent request notification email
   */
  async sendConsentRequestEmail(
    patientEmail: string,
    patientName: string,
    doctorName: string,
    hospitalName: string
  ): Promise<boolean> {
    const subject = 'Medical Records Access Request - MedLink';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 12px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🏥 Medical Records Access Request</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p><strong>Dr. ${doctorName}</strong> from <strong>${hospitalName}</strong> has requested access to your medical records on the MedLink platform.</p>
            <p><strong>What this means:</strong></p>
            <ul>
              <li>The doctor needs to view your health records for medical consultation</li>
              <li>All access is encrypted and blockchain-secured</li>
              <li>You have full control to grant or deny access</li>
              <li>You can revoke access at any time</li>
            </ul>
            <p style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=consent" class="button">Review Request</a>
            </p>
            <p><strong>Important:</strong> Only grant access to trusted healthcare providers.</p>
            <p>If you did not expect this request, please contact support immediately.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patientEmail, subject, html);
  }

  /**
   * Send consent granted notification email
   */
  async sendConsentGrantedEmail(
    doctorEmail: string,
    doctorName: string,
    patientName: string
  ): Promise<boolean> {
    const subject = 'Medical Records Access Granted - MedLink';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .button { display: inline-block; padding: 12px 30px; background: #11998e; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Access Granted</h1>
          </div>
          <div class="content">
            <p>Dear Dr. ${doctorName},</p>
            <p>Good news! <strong>${patientName}</strong> has granted you access to their medical records on MedLink.</p>
            <p><strong>You can now:</strong></p>
            <ul>
              <li>View patient's electronic health records (EHR)</li>
              <li>Access medical history and test results</li>
              <li>Upload new medical documents</li>
              <li>Generate zero-knowledge proofs for treatments</li>
            </ul>
            <p style="text-align: center;">
              <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard?tab=ehr-viewer" class="button">View Records</a>
            </p>
            <p><strong>Reminder:</strong> All patient data is confidential. Please handle with care and in accordance with HIPAA regulations.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
            <p>This is an automated message. Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(doctorEmail, subject, html);
  }

  /**
   * Send ZKP verification notification
   */
  async sendZKPVerificationEmail(
    patientEmail: string,
    patientName: string,
    proofValid: boolean,
    eligible: boolean,
    organType: string
  ): Promise<boolean> {
    // We treat "eligible" as the user-facing outcome. "proofValid" indicates cryptographic verification.
    // If the proof is invalid, we send a "verification failed" email; otherwise send eligible/not eligible.
    const subject = proofValid
      ? (eligible ? 'Transplant Eligibility Result: Eligible - MedLink' : 'Transplant Eligibility Result: Not Eligible - MedLink')
      : 'Transplant Eligibility Verification Failed - MedLink';

    const html = proofValid ? (
      eligible ? `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Eligibility Result: Eligible</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p>Great news! Your zero-knowledge proof for <strong>${organType} transplant eligibility</strong> has been verified, and the outcome is <strong>Eligible</strong>.</p>
            <p><strong>What's next:</strong></p>
            <ul>
              <li>You are now eligible for ${organType} transplant consideration</li>
              <li>Your privacy is protected through zero-knowledge cryptography</li>
              <li>Your position in the matching queue has been updated</li>
              <li>You will be notified when a matching organ becomes available</li>
            </ul>
            <p>Please ensure your contact information is up to date and remain accessible.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
          </div>
        </div>
      </body>
      </html>
    ` : `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #ef4444 0%, #f97316 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>❌ Eligibility Result: Not Eligible</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p>Your zero-knowledge proof for <strong>${organType} transplant eligibility</strong> has been verified, and the outcome is <strong>Not Eligible</strong>.</p>
            <p><strong>What this means:</strong></p>
            <ul>
              <li>You do not currently meet the eligibility criteria for this request</li>
              <li>Your private medical details remain protected (only the final outcome is shared)</li>
            </ul>
            <p>If you believe this is unexpected, please consult your healthcare provider for next steps.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform</p>
          </div>
        </div>
      </body>
      </html>
    `
    ) : `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #6b7280 0%, #111827 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ Verification Failed</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p>Your zero-knowledge proof for <strong>${organType} transplant eligibility</strong> could not be verified due to a technical verification failure.</p>
            <p>Please contact your healthcare provider or try generating a new proof.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patientEmail, subject, html);
  }

  /**
   * Send ZKP request submitted notification
   */
  async sendZKPRequestSubmittedEmail(
    patientEmail: string,
    patientName: string,
    organType: string
  ): Promise<boolean> {
    const subject = 'Transplant ZKP Request Submitted - MedLink';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .badge { display: inline-block; padding: 6px 12px; border-radius: 999px; background: #fff3cd; color: #856404; font-weight: bold; font-size: 12px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🧾 ZKP Request Submitted</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName || 'Patient'},</p>
            <p>Your transplant eligibility zero-knowledge proof request for <strong>${organType}</strong> has been submitted.</p>
            <p><span class="badge">Awaiting Doctor Verification</span></p>
            <p><strong>What happens next:</strong></p>
            <ul>
              <li>A doctor will verify the proof</li>
              <li>Your private medical inputs remain hidden (ZKP privacy)</li>
              <li>You will receive an email once the proof is verified or rejected</li>
            </ul>
            <p>If you did not submit this request, please contact support immediately.</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
            <p>This is an automated message. Please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patientEmail, subject, html);
  }

  /**
   * Send organ allocation notification
   */
  async sendOrganAllocationEmail(
    patientEmail: string,
    patientName: string,
    organType: string,
    hospitalName: string
  ): Promise<boolean> {
    const subject = '🚨 URGENT: Organ Match Found - MedLink';
    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .urgent { background: #ff6b6b; color: white; padding: 15px; border-radius: 5px; text-align: center; font-weight: bold; margin: 20px 0; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎯 ORGAN MATCH FOUND!</h1>
          </div>
          <div class="content">
            <div class="urgent">
              ⚠️ TIME SENSITIVE - IMMEDIATE ACTION REQUIRED ⚠️
            </div>
            <p>Dear ${patientName},</p>
            <p><strong>A matching ${organType} organ has been allocated to you!</strong></p>
            <p><strong>IMMEDIATE NEXT STEPS:</strong></p>
            <ol>
              <li>Contact ${hospitalName} IMMEDIATELY</li>
              <li>Arrange emergency transportation to the hospital</li>
              <li>Follow pre-surgery preparation instructions</li>
              <li>Bring all necessary medical documents</li>
            </ol>
            <p><strong>Important Information:</strong></p>
            <ul>
              <li>This allocation is time-sensitive</li>
              <li>The surgical team is being mobilized</li>
              <li>All details are securely recorded on blockchain</li>
            </ul>
            <p style="color: #ff6b6b; font-weight: bold;">DO NOT DELAY - Time is critical for transplant success!</p>
          </div>
          <div class="footer">
            <p>© 2026 MedLink Healthcare Platform | Emergency Notification System</p>
            <p>For immediate assistance, call the 24/7 hotline</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return await this.sendEmail(patientEmail, subject, html);
  }

  /**
   * Send custom email (public method for admin notifications)
   */
  async sendCustomEmail(
    to: string,
    subject: string,
    html: string,
    text?: string
  ): Promise<boolean> {
    return await this.sendEmail(to, subject, html, text);
  }

  /**
   * Check if email service is configured
   */
  isEnabled(): boolean {
    return this.isConfigured;
  }
}

// Export singleton instance
export const emailService = new EmailService();
