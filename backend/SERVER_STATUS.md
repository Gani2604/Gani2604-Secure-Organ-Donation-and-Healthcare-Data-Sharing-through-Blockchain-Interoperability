# Backend Server Status - ✅ RUNNING

## Server Information
- **Status:** ✅ RUNNING
- **Port:** 5000
- **Environment:** Development
- **Base URL:** http://localhost:5000

## Quick Links
- Health Check: http://localhost:5000/health
- API Info: http://localhost:5000/api

## Initialized Services

### ✅ MongoDB
- Connected to MongoDB Atlas successfully
- Ready for data persistence

### ⚠️ Blockchain (Partial)
- Connected to Ganache at http://localhost:7545
- Block number: 15
- **Note:** Smart contract ABIs not fully loaded (expected - will be deployed later)
- Running in offline mode for contract interactions

## Available API Endpoints

### 🩸 Donor Pledge API
```
POST   /api/donors/pledge         - Register donor pledge
GET    /api/donors/my-pledge/:wallet - Get pledge by wallet
PUT    /api/donors/revoke/:id     - Revoke pledge
GET    /api/donors/all            - Get all pledges (admin)
PUT    /api/donors/verify/:id     - Verify pledge (admin)
```

### 🏥 Organ Request API
```
POST   /api/requests/create       - Create organ request
GET    /api/requests/my-requests/:wallet - Get patient requests
PUT    /api/requests/cancel/:id   - Cancel request
GET    /api/requests/all          - Get all requests (admin/doctor)
```

### 📋 EHR (Medical Records) API
```
POST   /api/ehr/upload            - Upload medical record
GET    /api/ehr/records/:wallet   - Get patient records
GET    /api/ehr/record/:id        - Get specific record
POST   /api/ehr/consent/grant     - Grant access consent
GET    /api/ehr/consent/:wallet   - Get patient consents
PUT    /api/ehr/consent/revoke/:id - Revoke consent
PUT    /api/ehr/verify/:id        - Verify record (doctor/admin)
```

## Security Features
- ✅ JWT Authentication enabled
- ✅ Rate limiting active
- ✅ CORS configured for frontend (http://localhost:3000)
- ✅ AES-256-GCM encryption for medical data
- ✅ File upload security (multer)
- ✅ Request sanitization

## Data Storage
- **Current:** In-memory arrays (for development)
- **Planned:** MongoDB persistence
- **Encryption:** All sensitive data encrypted

## File Upload Limits
- Donor reports: 5MB (PDF/JPEG/PNG)
- Organ request reports: 10MB (PDF only)
- Medical records: 20MB (PDF/JPEG/PNG/DICOM)

## Testing the APIs

### Example: Health Check
```powershell
Invoke-RestMethod -Uri http://localhost:5000/health -Method GET
```

### Example: Create Donor Pledge (requires JWT token)
```powershell
$headers = @{
    "Authorization" = "Bearer YOUR_JWT_TOKEN"
}

$body = @{
    fullName = "John Doe"
    age = 30
    organsToDonate = @("Kidney", "Liver")
    medicalHistory = "Healthy, no major illnesses"
    donorAddress = "0xE72D820147576dBD3C4E5b806e4195654C4557da"
} | ConvertTo-Json

Invoke-RestMethod -Uri http://localhost:5000/api/donors/pledge -Method POST -Headers $headers -Body $body -ContentType "application/json"
```

## Warnings (Non-Critical)
- ⚠️ Smart contract ABIs not loaded (will be deployed in Module A)
- ⚠️ Mongoose duplicate index warning (cosmetic, doesn't affect functionality)

## Next Steps
1. ✅ Backend APIs complete and running
2. 🔄 Create frontend API service layer to connect pages to backend
3. 🔄 Replace mock data in frontend with real API calls
4. 🔄 Deploy smart contracts to Ganache
5. 🔄 Switch from in-memory to MongoDB persistence

## Documentation
- Full API Documentation: `/backend/API_DOCUMENTATION.md`
- Includes cURL examples, request/response formats, and security details

---

**Status:** Backend ready for frontend integration! 🚀
