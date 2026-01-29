import nodemailer from 'nodemailer';
import { logger } from '../utils/logger';

/**
 * Email Service for Sending Notifications
 * Uses Nodemailer with Gmail SMTP
 */
class EmailService {
  private transporter: nodemailer.Transporter | null = null;
  private isConfigured: boolean = false;

  /**
   * Initialize email transporter
   */
  initialize(): void {
    try {
      const smtpHost = process.env.SMTP_HOST;
      const smtpPort = parseInt(process.env.SMTP_PORT || '587');
      const smtpUser = process.env.SMTP_USER;
      const smtpPass = process.env.SMTP_PASS;
      const emailFrom = process.env.EMAIL_FROM;

      if (!smtpHost || !smtpUser || !smtpPass || !emailFrom) {
        logger.warn('⚠️ Email service not configured - missing SMTP credentials');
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

      this.isConfigured = true;
      logger.info('✅ Email service initialized');
      
      // Verify connection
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
      logger.info('✅ SMTP connection verified');
    } catch (error) {
      logger.error('❌ SMTP connection failed:', error);
      this.isConfigured = false;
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
    if (!this.isConfigured || !this.transporter) {
      logger.warn('⚠️ Email service not configured - skipping email');
      return false;
    }

    try {
      const info = await this.transporter.sendMail({
        from: `"MedLink Healthcare" <${process.env.EMAIL_FROM}>`,
        to,
        subject,
        text: text || subject,
        html
      });

      logger.info(`✅ Email sent to ${to}: ${info.messageId}`);
      return true;
    } catch (error) {
      logger.error(`❌ Failed to send email to ${to}:`, error);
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
            <p>© 2024 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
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
            <p>© 2024 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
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
    verified: boolean,
    organType: string
  ): Promise<boolean> {
    const subject = verified 
      ? 'Transplant Eligibility Verified - MedLink'
      : 'Transplant Eligibility Verification Failed - MedLink';

    const html = verified ? `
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
            <h1>✅ Eligibility Verified</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p>Great news! Your zero-knowledge proof for <strong>${organType} transplant eligibility</strong> has been successfully verified.</p>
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
            <p>© 2024 MedLink Healthcare Platform | Blockchain-Secured Medical Records</p>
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
          .header { background: linear-gradient(135deg, #ee0979 0%, #ff6a00 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>⚠️ Verification Issue</h1>
          </div>
          <div class="content">
            <p>Dear ${patientName},</p>
            <p>Your zero-knowledge proof for <strong>${organType} transplant eligibility</strong> could not be verified.</p>
            <p><strong>Possible reasons:</strong></p>
            <ul>
              <li>Incomplete medical information</li>
              <li>Eligibility criteria not met</li>
              <li>Technical error during verification</li>
            </ul>
            <p>Please contact your healthcare provider or support team for assistance.</p>
          </div>
          <div class="footer">
            <p>© 2024 MedLink Healthcare Platform</p>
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
            <p>© 2024 MedLink Healthcare Platform | Emergency Notification System</p>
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
