# MedLink Backend API Documentation

## Base URL
```
http://localhost:5000/api
```

## Authentication
All endpoints require JWT authentication via the `authenticate` middleware.

Include the token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

---

## 🩸 Donor Pledge API (`/api/donors`)

### 1. Create Donor Pledge
**Endpoint:** `POST /api/donors/pledge`

**Request:**
- Content-Type: `multipart/form-data`
- Body:
  - `fullName` (string, required)
  - `age` (number, required, ≥18)
  - `organsToDonate` (string[], required) - Array of organs
  - `medicalHistory` (string, required)
  - `donorAddress` (string, required) - Wallet address
  - `file` (file, optional) - Medical report (PDF/JPEG/PNG, max 5MB)

**Response:**
```json
{
  "success": true,
  "message": "Donor pledge registered successfully",
  "data": {
    "pledgeId": "PLEDGE-1234567890-1",
    "txHash": "0x...",
    "status": "pending"
  }
}
```

### 2. Get My Pledge
**Endpoint:** `GET /api/donors/my-pledge/:walletAddress`

**Response:**
```json
{
  "success": true,
  "data": {
    "pledgeId": "PLEDGE-1234567890-1",
    "fullName": "John Doe",
    "age": 30,
    "organsToDonate": ["Kidney", "Liver"],
    "status": "verified",
    "registeredAt": "2024-01-15T10:30:00.000Z"
  }
}
```

### 3. Revoke Pledge
**Endpoint:** `PUT /api/donors/revoke/:pledgeId`

**Request Body:**
```json
{
  "donorAddress": "0x..."
}
```

### 4. Get All Pledges (Admin)
**Endpoint:** `GET /api/donors/all`

**Query Parameters:**
- `status` (optional) - Filter by status
- `organType` (optional) - Filter by organ

### 5. Verify Pledge (Admin)
**Endpoint:** `PUT /api/donors/verify/:pledgeId`

**Request Body:**
```json
{
  "verifiedBy": "0x..."
}
```

---

## 🏥 Organ Request API (`/api/requests`)

### 1. Create Organ Request
**Endpoint:** `POST /api/requests/create`

**Request:**
- Content-Type: `multipart/form-data`
- Body:
  - `organType` (string, required)
  - `urgency` (number, required, 1-5)
  - `bloodType` (string, required)
  - `medicalCondition` (string, required)
  - `hospitalName` (string, required)
  - `patientAddress` (string, required)
  - `doctorReport` (file, optional) - PDF only, max 10MB

**Response:**
```json
{
  "success": true,
  "message": "Organ request created successfully",
  "data": {
    "requestId": "REQ-1234567890-1",
    "txHash": "0x...",
    "status": "pending"
  }
}
```

### 2. Get My Requests
**Endpoint:** `GET /api/requests/my-requests/:patientAddress`

**Response:**
```json
{
  "success": true,
  "count": 2,
  "data": [
    {
      "requestId": "REQ-1234567890-1",
      "organType": "Kidney",
      "urgency": 5,
      "status": "pending",
      "createdAt": "2024-01-15T10:30:00.000Z"
    }
  ]
}
```

### 3. Cancel Request
**Endpoint:** `PUT /api/requests/cancel/:requestId`

**Request Body:**
```json
{
  "patientAddress": "0x..."
}
```

### 4. Get All Requests (Admin/Doctor)
**Endpoint:** `GET /api/requests/all`

**Query Parameters:**
- `status` (optional) - Filter by status (pending/matched/approved/completed/cancelled)
- `organType` (optional) - Filter by organ type

---

## 📋 Electronic Health Records API (`/api/ehr`)

### 1. Upload Medical Record
**Endpoint:** `POST /api/ehr/upload`

**Request:**
- Content-Type: `multipart/form-data`
- Body:
  - `patientAddress` (string, required)
  - `recordType` (string, required) - lab_report/prescription/scan/diagnosis/other
  - `description` (string, optional)
  - `doctorAddress` (string, required)
  - `hospitalName` (string, optional)
  - `dateOfRecord` (string, optional)
  - `file` (file, required) - PDF/JPEG/PNG/DICOM, max 20MB

**Response:**
```json
{
  "success": true,
  "message": "Medical record uploaded successfully",
  "data": {
    "recordId": "EHR-1234567890-1",
    "fileHash": "sha256hash...",
    "txHash": "0x..."
  }
}
```

### 2. Get Patient Records
**Endpoint:** `GET /api/ehr/records/:patientAddress`

**Response:**
```json
{
  "success": true,
  "count": 3,
  "data": [
    {
      "recordId": "EHR-1234567890-1",
      "recordType": "lab_report",
      "fileName": "blood_test.pdf",
      "uploadedAt": "2024-01-15T10:30:00.000Z",
      "isVerified": true
    }
  ]
}
```

### 3. Get Specific Record
**Endpoint:** `GET /api/ehr/record/:recordId`

**Query Parameters:**
- `includeFile=true` - Download decrypted file

**Response (metadata only):**
```json
{
  "success": true,
  "data": {
    "recordId": "EHR-1234567890-1",
    "recordType": "lab_report",
    "description": "Routine blood test",
    "fileHash": "sha256hash..."
  }
}
```

**Response (with file):**
Returns the decrypted file as a download.

### 4. Grant Consent
**Endpoint:** `POST /api/ehr/consent/grant`

**Request Body:**
```json
{
  "patientAddress": "0x...",
  "granteeAddress": "0x...",
  "recordIds": ["EHR-1234567890-1", "EHR-1234567890-2"],
  "expiresAt": "2024-12-31T23:59:59.000Z"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Consent granted successfully",
  "data": {
    "consentId": "CONSENT-1234567890-1",
    "txHash": "0x..."
  }
}
```

### 5. Get Patient Consents
**Endpoint:** `GET /api/ehr/consent/:patientAddress`

### 6. Revoke Consent
**Endpoint:** `PUT /api/ehr/consent/revoke/:consentId`

**Request Body:**
```json
{
  "patientAddress": "0x..."
}
```

### 7. Verify Record (Doctor/Admin)
**Endpoint:** `PUT /api/ehr/verify/:recordId`

**Request Body:**
```json
{
  "verifiedBy": "0x..."
}
```

---

## 🔐 Security Features

### Encryption
- **Algorithm:** AES-256-GCM
- **Medical Data:** All sensitive medical information is encrypted before storage
- **File Encryption:** Uploaded files are encrypted with unique keys

### Data Hashing
- **Algorithm:** SHA-256
- **Purpose:** File integrity verification and blockchain anchoring

### Blockchain Integration
- Mock transaction hashes generated for development
- Production will integrate with Ganache/Ethereum network

---

## 📊 Status Codes

| Code | Description |
|------|-------------|
| 200  | Success |
| 201  | Created |
| 400  | Bad Request (validation errors) |
| 401  | Unauthorized (missing/invalid token) |
| 404  | Not Found |
| 500  | Internal Server Error |

---

## 🧪 Testing with cURL

### Create Donor Pledge
```bash
curl -X POST http://localhost:5000/api/donors/pledge \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "fullName=John Doe" \
  -F "age=30" \
  -F "organsToDonate=Kidney" \
  -F "organsToDonate=Liver" \
  -F "medicalHistory=No major illnesses" \
  -F "donorAddress=0xE72D820147576dBD3C4E5b806e4195654C4557da" \
  -F "file=@medical_report.pdf"
```

### Get My Requests
```bash
curl -X GET http://localhost:5000/api/requests/my-requests/0xE72D820147576dBD3C4E5b806e4195654C4557da \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Upload Medical Record
```bash
curl -X POST http://localhost:5000/api/ehr/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "patientAddress=0xE72D820147576dBD3C4E5b806e4195654C4557da" \
  -F "recordType=lab_report" \
  -F "description=Routine blood test" \
  -F "doctorAddress=0x3163A00111011af736dC11C253C854BEEd3768ac" \
  -F "hospitalName=City Hospital" \
  -F "file=@blood_test.pdf"
```

---

## 🚀 Development Notes

### In-Memory Storage
Currently using in-memory arrays for development:
- `donorPledges[]` in `donors.ts`
- `organRequests[]` in `requests.ts`
- `ehrRecords[]` and `consentRecords[]` in `ehr.ts`

### TODO: Production Enhancements
- [ ] Replace in-memory storage with MongoDB
- [ ] Integrate actual smart contract transactions
- [ ] Add WebSocket for real-time updates
- [ ] Implement proper file storage (IPFS/S3)
- [ ] Add comprehensive input validation
- [ ] Implement request pagination
- [ ] Add audit logging
- [ ] Set up database backups

---

## 📝 Notes

- All wallet addresses are case-insensitive (converted to lowercase)
- Files are encrypted before storage for HIPAA compliance
- Medical conditions and history are encrypted using AES-256-GCM
- Transaction hashes are currently mocked for development
- Authentication middleware validates JWT tokens from login
