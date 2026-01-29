# Admin Dashboard Visibility Fix - Summary

## Problem
Patient actions (donor pledges, organ requests) create MongoDB documents and blockchain transactions, but Admin dashboard shows ZERO pending items.

## Root Cause Analysis
1. **Data exists in MongoDB**: Confirmed via direct query - found organ request with status "pending" (lowercase)
2. **Status mismatch**: Backend uses correct lowercase status values (DonorStatus.PENDING = 'pending')
3. **Missing admin endpoint**: No `GET /api/admin/requests/pending` endpoint existed
4. **No real-time notifications**: WebSocket emissions not implemented for new pledges/requests

## Changes Implemented

### 1. Added Missing Admin Endpoint (`backend/src/routes/admin.ts`)
**NEW: GET /api/admin/requests/pending**
- Location: Line 119 (after donors/pending endpoint)
- Query: `{ status: RequestStatus.PENDING }` (lowercase 'pending')
- Returns: Array of pending organ requests with fields:
  - `_id`, `patientAddress`, `organType`, `urgency`, `bloodType`
  - `status`, `priority`, `hospitalId`, `doctorNotes`
  - `createdAt`, `txHash`
- Includes logging: `[ADMIN API] Found X pending organ requests`
- Supports filters: `bloodType`, `organType`, `urgency`
- Supports pagination: `page`, `limit`, `sortBy`, `sortOrder`

### 2. Enhanced Logging (`backend/src/routes/admin.ts`)
**GET /api/admin/donors/pending** (Line 84)
- Added: `console.log([ADMIN API] Found ${donors.length} pending donors (total: ${total}))`

### 3. WebSocket Real-Time Notifications

#### New WebSocket Methods (`backend/src/services/websocket.ts` - Lines 320-345)
```typescript
notifyNewDonorPledge(pledgeData: any): void {
  this.emitToRole('ADMIN', 'admin:new-pledge', { ...pledgeData });
}

notifyNewOrganRequest(requestData: any): void {
  this.emitToRole('ADMIN', 'admin:new-request', { ...requestData });
}
```

#### Donor Pledge Creation (`backend/src/routes/donors.ts` - Line 309)
**POST /api/donors/pledge** - Added after `donorPledge.save()`:
```typescript
console.log(`[DB SAVE] Donor saved: { _id: ${donorPledge._id}, patientAddress: '${donorAddress}', status: '${donorPledge.status}' }`);

websocketService.notifyNewDonorPledge({
  _id: donorPledge._id,
  patientAddress: donorPledge.donorAddress,
  name: donorPledge.name,
  bloodType: bloodTypeToString(donorPledge.bloodType),
  organs: donorPledge.organs.map(organ => organTypeToString(organ)),
  status: donorPledge.status,
  createdAt: donorPledge.createdAt
});

console.log(`📡 io.emit('admin:new-pledge', { _id: ${donorPledge._id}, patientAddress: '${donorAddress}' })`);
```

#### Organ Request Creation (`backend/src/routes/requests.ts` - Line 253)
**POST /api/requests/create** - Added after `organRequest.save()`:
```typescript
console.log(`[DB SAVE] Organ request saved: { _id: ${organRequest._id}, patientAddress: '${patientAddress}', status: '${organRequest.status}' }`);

websocketService.notifyNewOrganRequest({
  _id: organRequest._id,
  patientAddress: organRequest.patientAddress,
  organType: OrganType[organRequest.organType],
  urgency: organRequest.urgency,
  bloodType: BloodType[organRequest.bloodType],
  status: organRequest.status,
  priority: organRequest.priority,
  createdAt: organRequest.createdAt
});

console.log(`📡 io.emit('admin:new-request', { _id: ${organRequest._id}, patientAddress: '${patientAddress}' })`);
```

## Testing Steps

### Step 1: Verify MongoDB Data Exists
```powershell
cd "c:\Users\devul\Desktop\Major project\Organ\backend"
node -e "const mongoose = require('mongoose'); require('dotenv').config(); mongoose.connect(process.env.MONGODB_URI).then(async () => { const requests = await mongoose.connection.db.collection('organrequests').find({ status: 'pending' }).toArray(); console.log('PENDING REQUESTS:', JSON.stringify(requests, null, 2)); process.exit(0); });"
```

**Expected Output**: JSON array with at least one organ request with status "pending"

### Step 2: Test Admin Endpoints (Start Backend First)
```powershell
# Terminal 1 - Start Backend
cd "c:\Users\devul\Desktop\Major project\Organ\backend"
npm run dev
# Wait for: "✅ MedLink API ready for healthcare data management"
```

```powershell
# Terminal 2 - Test Donors Endpoint
$response = Invoke-WebRequest -Uri "http://localhost:5000/api/admin/donors/pending" -Method GET -Headers @{ "Authorization" = "Bearer metamask-authenticated"; "x-wallet-address" = "0x31f29a8490c37b3ab3831a9ce8c8964482d79668" }
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

**Expected Server Logs:**
```
[AUTH] Token parse attempt: Bearer m...
[AUTH] Normalized token: metamask...
⚠️ DEV MODE: Bypassing authentication
[ADMIN API] Found 0 pending donors (total: 0)
```

**Expected Response:**
```json
{
  "success": true,
  "data": [],
  "pagination": {
    "currentPage": 1,
    "totalPages": 0,
    "totalItems": 0,
    "itemsPerPage": 10
  }
}
```

```powershell
# Terminal 2 - Test Requests Endpoint
$response = Invoke-WebRequest -Uri "http://localhost:5000/api/admin/requests/pending" -Method GET -Headers @{ "Authorization" = "Bearer metamask-authenticated"; "x-wallet-address" = "0x31f29a8490c37b3ab3831a9ce8c8964482d79668" }
$response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10
```

**Expected Server Logs:**
```
[ADMIN API] Found 1 pending organ requests (total: 1)
```

**Expected Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "69023e7dab7adf4a645ba7d7",
      "patientAddress": "0xe72d820147576dbd3c4e5b806e4195654c4557da",
      "organType": "LUNGS",
      "urgency": 1,
      "bloodType": "AB_POSITIVE",
      "status": "pending",
      "priority": 2000,
      "hospitalId": "City Hospital",
      "doctorNotes": "need lung",
      "createdAt": "2025-10-29T16:19:09.208Z",
      "txHash": "0x66052b5284c6cffad312d0baa4398525e1ca5aff3681ecb8ff4fe6b564394abe"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 1,
    "totalItems": 1,
    "itemsPerPage": 10
  }
}
```

### Step 3: Test Real-Time WebSocket Emission
**Create a new donor pledge as patient (via frontend or API):**

```powershell
# This would be done via frontend UI, but shows expected server logs
```

**Expected Server Logs:**
```
📥 Received pledge request: { fullName: 'Test User', age: 25, ... }
🔗 Attempting blockchain transaction...
✅ Blockchain transaction successful!
   TX Hash: 0x...
   Gas Used: ...
✅ New donor pledge created in MongoDB: 673... for 0xe72d...
✅ Status: pending (should be: pending)
[DB SAVE] Donor saved: { _id: 673..., patientAddress: '0xe72d...', status: 'pending' }
📡 io.emit('admin:new-pledge', { _id: 673..., patientAddress: '0xe72d...' })
📬 New donor pledge notification sent to admins
```

**Expected WebSocket Event (Admin clients receive):**
```json
{
  "type": "new_pledge",
  "message": "New donor pledge from Test User",
  "_id": "673...",
  "patientAddress": "0xe72d...",
  "name": "Test User",
  "bloodType": "O+",
  "organs": ["HEART", "KIDNEY"],
  "status": "pending",
  "createdAt": "2025-11-03T...",
  "timestamp": "2025-11-03T..."
}
```

### Step 4: Verify Admin Dashboard Updates
1. Open admin dashboard in browser
2. Navigate to "Pending Approvals" or "Donor Pledges" section
3. Should see count > 0 and list of pending items
4. Create new pledge as patient → Admin dashboard should update in real-time

## Frontend Changes Needed (If Not Already Implemented)

### Admin Dashboard Component
```typescript
// Subscribe to WebSocket events
useEffect(() => {
  websocketService.on('admin:new-pledge', (data) => {
    console.log('[ADMIN FRONTEND] New pledge received:', data);
    // Refresh donors list or add to state
    fetchPendingDonors();
  });

  websocketService.on('admin:new-request', (data) => {
    console.log('[ADMIN FRONTEND] New request received:', data);
    // Refresh requests list or add to state
    fetchPendingRequests();
  });

  return () => {
    websocketService.off('admin:new-pledge');
    websocketService.off('admin:new-request');
  };
}, []);
```

### API Calls
```typescript
// Replace mock endpoints with real API calls
const fetchPendingDonors = async () => {
  console.debug('[ADMIN FRONTEND] Fetching pending donors...');
  const response = await apiService.get('/api/admin/donors/pending');
  console.debug('[ADMIN FRONTEND] Donors response:', response.data);
  setDonors(response.data.data);
};

const fetchPendingRequests = async () => {
  console.debug('[ADMIN FRONTEND] Fetching pending requests...');
  const response = await apiService.get('/api/admin/requests/pending');
  console.debug('[ADMIN FRONTEND] Requests response:', response.data);
  setRequests(response.data.data);
};
```

## Verification Checklist

- [x] MongoDB contains pending organ requests (confirmed via direct query)
- [x] Admin endpoint `/api/admin/requests/pending` created
- [x] Logging added to both admin endpoints
- [x] WebSocket service methods created (`notifyNewDonorPledge`, `notifyNewOrganRequest`)
- [x] WebSocket emissions added to pledge creation
- [x] WebSocket emissions added to request creation
- [ ] Backend server running without errors
- [ ] Admin endpoints return correct data
- [ ] Donor pledge creation logs show WebSocket emission
- [ ] Organ request creation logs show WebSocket emission
- [ ] Admin dashboard receives real-time updates

## Known Issues
1. **SMTP Error** (Non-critical): Email service configuration issue - doesn't affect core functionality
2. **Mongoose Warnings** (Non-critical): Duplicate index warnings - doesn't affect queries
3. **No ZKP Endpoint**: ZKP proof pending endpoint not implemented (would need similar pattern)

## Next Steps for ZKP Proofs (If Needed)
1. Add `GET /api/admin/zkp/pending` endpoint in admin.ts
2. Query: `ZKPProof.find({ status: 'pending' })`
3. Add `websocketService.notifyNewZKPProof()` method
4. Emit from ZKP generation endpoint
