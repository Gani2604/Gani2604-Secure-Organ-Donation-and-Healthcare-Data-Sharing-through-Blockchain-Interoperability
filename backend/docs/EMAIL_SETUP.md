# Email Service Setup Guide

## Overview
The MedLink system uses Nodemailer with Gmail SMTP for sending email notifications to patients and doctors.

## Email Notifications

The system sends emails for the following events:

1. **Consent Request** - When a doctor requests access to patient records
2. **Consent Granted** - When a patient grants access to their records
3. **ZKP Verification** - When a patient's eligibility proof is verified
4. **Organ Allocation** - URGENT notification when a patient is matched with an organ

## Gmail SMTP Setup

### Step 1: Create a Gmail App Password

1. Go to your Google Account settings: https://myaccount.google.com/
2. Navigate to **Security** → **2-Step Verification** (enable if not already)
3. Scroll down to **App passwords**
4. Click **Select app** → Choose **Mail**
5. Click **Select device** → Choose **Other (Custom name)**
6. Enter "MedLink Backend" and click **Generate**
7. Copy the 16-character password (format: xxxx xxxx xxxx xxxx)

### Step 2: Configure Environment Variables

Add these to your `.env` file:

```bash
# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx  # App password from Step 1
EMAIL_FROM="MedLink Organ Transplant System <your-email@gmail.com>"
```

### Step 3: Test the Configuration

Start the backend server:
```bash
npm run dev
```

You should see:
```
📧 Email service initialized
✓ Email service ready - SMTP connection verified
```

If you see a warning, check your credentials and ensure 2-Step Verification is enabled.

## Alternative SMTP Providers

### SendGrid
```bash
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
EMAIL_FROM="MedLink <noreply@yourdomain.com>"
```

### Mailgun
```bash
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@yourdomain.mailgun.org
SMTP_PASS=your-mailgun-password
EMAIL_FROM="MedLink <noreply@yourdomain.com>"
```

### AWS SES
```bash
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your-ses-access-key
SMTP_PASS=your-ses-secret-key
EMAIL_FROM="MedLink <noreply@yourdomain.com>"
```

## Email Templates

All emails use professional HTML templates with:
- Responsive design
- Gradient headers
- Call-to-action buttons
- Branded footers
- Inline CSS for compatibility

### Customizing Templates

Edit `backend/src/services/email.ts` to customize:
- Colors and branding
- Email copy and messaging
- Footer information
- Button styles

## Testing Emails

### 1. Test Consent Request
```bash
# In Postman or frontend
POST /api/doctor/consent/request
{
  "patientAddress": "0x..."
}
```

### 2. Test Consent Granted
```bash
# In frontend patient portal
Grant consent to a doctor
```

### 3. Monitor Logs
```bash
# Watch backend logs
npm run dev

# You should see:
# ✅ Consent request email sent to patient@example.com
# ✅ Consent granted email sent to doctor@example.com
```

## Troubleshooting

### "Email service not configured"
- Check that all SMTP environment variables are set
- Restart the backend server after adding variables

### "Invalid login: 535-5.7.8"
- Use an App Password, not your regular Gmail password
- Ensure 2-Step Verification is enabled
- Check that SMTP_USER matches the email generating the App Password

### "Connection timeout"
- Check your firewall settings
- Ensure port 587 is not blocked
- Try port 465 with `secure: true` instead

### Emails not arriving
- Check spam/junk folder
- Verify patient/doctor email addresses in User model
- Check backend logs for email sending errors
- Test with a different recipient email

## Security Best Practices

1. **Never commit `.env` file** - Use `.env.example` as template
2. **Use App Passwords** - Never use your main Gmail password
3. **Rotate credentials** - Change App Password periodically
4. **Limit rate** - Email service has built-in error handling
5. **Monitor usage** - Check Gmail sending limits (500/day for free accounts)

## Production Recommendations

For production deployments:

1. **Use a transactional email service** (SendGrid, Mailgun, AWS SES)
2. **Set up a custom domain** for professional sender addresses
3. **Configure SPF, DKIM, and DMARC** records
4. **Monitor delivery rates** and bounce handling
5. **Implement email queuing** for high volume
6. **Add unsubscribe functionality** for compliance

## Email Service Architecture

```
Backend Routes (doctor.ts, ehr.ts)
    ↓
emailService.sendConsentRequestEmail()
    ↓
nodemailer.createTransport()
    ↓
Gmail SMTP (smtp.gmail.com:587)
    ↓
Recipient Inbox
```

## API Integration

Emails are automatically sent when:

1. **Doctor requests consent**: `POST /api/doctor/consent/request`
   - Triggers: `emailService.sendConsentRequestEmail()`
   - Recipient: Patient email
   
2. **Patient grants consent**: `POST /api/ehr/consent/grant`
   - Triggers: `emailService.sendConsentGrantedEmail()`
   - Recipient: Doctor email

3. **ZKP verification**: (To be integrated)
   - Triggers: `emailService.sendZKPVerificationEmail()`
   - Recipient: Patient email

4. **Organ allocation**: (To be integrated)
   - Triggers: `emailService.sendOrganAllocationEmail()`
   - Recipient: Patient email (URGENT)

## Support

For issues or questions:
- Check backend logs: `logs/medlink.log`
- Enable debug logging: `LOG_LEVEL=debug`
- Review nodemailer docs: https://nodemailer.com/
