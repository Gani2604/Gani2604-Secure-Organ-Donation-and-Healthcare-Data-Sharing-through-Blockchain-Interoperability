# Task 4: End-to-End Testing Guide

## Real-Time Scenarios Testing

This document provides comprehensive testing steps to verify the MedLink system works with real-time data, WebSocket notifications, email alerts, and API integrations.

## Prerequisites

### 1. Backend Running
```bash
cd backend
npm run dev
```
Expected output:
- ✅ MongoDB connected
- 🔌 WebSocket ready for real-time notifications  
- 📧 Email service initialized
- 🚀 Server running on port 5000

### 2. Frontend Running
```bash
cd frontend
npm run dev
```
Expected output:
- Server running on port 3000 or 5173

### 3. Required Setup
- MongoDB running (local or Atlas)
- SMTP credentials configured in `.env` (optional for email testing)
- Test user accounts created (doctor and patient)

## Test Scenarios

### Scenario 1: Doctor Dashboard Real-Time Stats

**Objective**: Verify doctor dashboard loads real data from MongoDB and updates in real-time

**Steps**:
1. Login as Doctor
   - Navigate to `/auth/signin`
   - Use doctor credentials
   - Wallet: `0xDoctor...`

2. View Dashboard
   - Navigate to `/doctor-dashboard`
   - Check Overview tab

**Expected Results**:
- ✅ Dashboard loads without errors
- ✅ Stats cards show real numbers:
  - Total Patients (from User collection)
  - EHR Records Uploaded (from EHRRecord collection)
  - ZKP Proofs Verified (from ZKProof collection)
  - Organ Matches (from allocations)
- ✅ Recent Activity list shows actual database records
- ✅ Activity icons display correctly
- ✅ Timestamps show relative time ("5m ago", "2h ago")
- ✅ Auto-refresh enabled (updates every 30 seconds)

**Verification**:
```bash
# Check browser console
- Should see: "✅ WebSocket connected"
- Should see API call: GET /api/doctor/dashboard/stats
- No 404 or 500 errors
```

### Scenario 2: Doctor Allocation History

**Objective**: Test allocation history with real API and filtering

**Steps**:
1. Navigate to Allocation History tab
2. Page loads allocation data from `/api/allocations/history`
3. Test filters:
   - Filter by organ type (heart, liver, kidney)
   - Filter by status (pending, completed, cancelled)
   - Search by patient name
   - Filter by date range

**Expected Results**:
- ✅ Allocations load from API
- ✅ Pagination works (10 items per page)
- ✅ Filters apply correctly
- ✅ Search filters results instantly
- ✅ Status badges show correct colors
- ✅ Click allocation opens detail modal
- ✅ Export button downloads CSV

**Verification**:
```bash
# Network tab
GET /api/allocations/history?page=1&limit=10
Response: { success: true, data: { allocations: [...], pagination: {...} } }
```

### Scenario 3: Doctor Patient Notes CRUD

**Objective**: Test creating, reading, updating, and deleting clinical notes

**Steps**:

#### Create Note
1. Navigate to Patient Notes tab
2. Select a patient from list
3. Click "Add New Note" button
4. Fill form:
   - Title: "Initial Consultation"
   - Category: "Consultation"
   - Content: "Patient presents with..."
5. Click "Save Note"

**Expected Results**:
- ✅ Note form modal opens
- ✅ Form validates required fields
- ✅ API call: `POST /api/notes`
- ✅ Success alert: "Note added successfully"
- ✅ Note list refreshes with new note
- ✅ New note appears at top of list

#### Read Notes
1. Select patient
2. View notes list

**Expected Results**:
- ✅ API call: `GET /api/notes/patient/:address`
- ✅ Notes display with:
  - Title, category badge, content preview
  - Creation and update timestamps
  - Edit and Delete buttons

#### Update Note
1. Click Edit icon on a note
2. Modify title or content
3. Click "Save Note"

**Expected Results**:
- ✅ Form pre-fills with existing data
- ✅ API call: `PUT /api/notes/:noteId`
- ✅ Success alert: "Note updated successfully"
- ✅ Updated note reflects changes
- ✅ "updatedAt" timestamp updates

#### Delete Note
1. Click Delete icon on a note
2. Confirm deletion

**Expected Results**:
- ✅ Confirmation dialog appears
- ✅ API call: `DELETE /api/notes/:noteId`
- ✅ Success alert: "Note deleted successfully"
- ✅ Note removed from list
- ✅ List refreshes

**Verification**:
```bash
# Check MongoDB
db.doctornotes.find().pretty()

# Should see notes with:
- noteId
- doctorAddress
- patientAddress
- title, content, category
- createdAt, updatedAt
```

### Scenario 4: WebSocket Real-Time Notifications

**Objective**: Verify real-time notifications work via WebSocket

**Steps**:

#### Setup
1. Open two browser windows:
   - Window A: Doctor logged in
   - Window B: Patient logged in

#### Test Consent Request Notification
1. Window A (Doctor):
   - Navigate to Patient Search
   - Request consent from patient
2. Window B (Patient):
   - Should receive real-time notification

**Expected Results**:
- ✅ Browser notification appears (if permission granted)
- ✅ Notification title: "Consent Request"
- ✅ Notification body: "Dr. [Name] requests access to your medical records"
- ✅ WebSocket event received: `consent:request`
- ✅ Notification icon displayed
- ✅ Click notification focuses browser window

#### Test Consent Granted Notification
1. Window B (Patient):
   - Grant consent to doctor
2. Window A (Doctor):
   - Should receive real-time notification

**Expected Results**:
- ✅ Browser notification appears
- ✅ Title: "Consent Granted"
- ✅ Body: "Patient [Name] granted you access"
- ✅ WebSocket event: `consent:granted`
- ✅ Dashboard stats update automatically

**Verification**:
```bash
# Browser console (both windows)
Window A: ✅ WebSocket connected: [socket-id]
Window B: ✅ WebSocket connected: [socket-id]

# When consent requested:
Window B console: 🔔 Consent request from Dr. [Name]

# When consent granted:
Window A console: ✅ Consent granted by Patient [Address]
```

### Scenario 5: Email Notifications

**Objective**: Test email delivery for consent requests and grants

**Prerequisites**:
- SMTP credentials configured in backend `.env`
- Patient and doctor emails set in User records

**Steps**:

#### Test Consent Request Email
1. Doctor requests consent from patient
2. Check patient's email inbox

**Expected Email**:
- ✅ Subject: "Doctor Requests Access to Your Medical Records"
- ✅ From: "MedLink Organ Transplant System"
- ✅ Content:
  - Professional HTML template
  - Purple/violet gradient header
  - Doctor name mentioned
  - Hospital name mentioned
  - "Review Request" button (styled)
  - Branded footer
- ✅ Email renders correctly on desktop
- ✅ Email renders correctly on mobile

#### Test Consent Granted Email
1. Patient grants consent
2. Check doctor's email inbox

**Expected Email**:
- ✅ Subject: "Patient Granted You Access to Medical Records"
- ✅ From: "MedLink Organ Transplant System"
- ✅ Content:
  - Professional HTML template
  - Green gradient header (success theme)
  - Patient name mentioned
  - "View Records" button (styled)
  - Branded footer

**Verification**:
```bash
# Backend logs
✅ Consent request email sent to patient@example.com
✅ Consent granted email sent to doctor@example.com

# If SMTP not configured:
⚠️ Email service not configured - missing SMTP credentials
```

### Scenario 6: Organ Allocation with Notifications

**Objective**: Test allocation creation with WebSocket + Email notifications

**Prerequisites**:
- Admin account logged in
- Patient and donor accounts exist

**Steps**:
1. Admin creates allocation:
   - Navigate to `/admin/allocations`
   - Click "Create Allocation"
   - Fill form:
     - Patient Address: `0xPatient...`
     - Donor Address: `0xDonor...`
     - Organ Type: Heart
     - Urgency Level: Critical
     - Compatibility Score: 98
   - Submit form

**Expected Results**:

#### API Response
- ✅ API call: `POST /api/allocations`
- ✅ Response: `{ success: true, data: { allocationId: "ALLOC-..." } }`
- ✅ Allocation saved to MongoDB
- ✅ Transaction hash recorded (if blockchain enabled)

#### WebSocket Notifications
- ✅ Patient receives notification: "🚨 Organ Match Found!"
- ✅ Donor receives notification: "Your organ has been matched"
- ✅ Browser notifications appear for both

#### Email Notifications
- ✅ Patient receives URGENT email:
  - Subject: "URGENT: Organ Match Found"
  - Red/pink gradient header
  - Emergency styling
  - Organ type: Heart
  - Hospital details
  - Contact information
- ✅ Donor receives notification email (if configured)

#### Dashboard Updates
- ✅ Doctor dashboard stats update (if auto-refresh enabled)
- ✅ Allocation appears in Allocation History
- ✅ Allocation status: "pending"

**Verification**:
```bash
# MongoDB
db.organallocations.find({ allocationId: "ALLOC-..." }).pretty()

# Expected fields:
{
  allocationId: "ALLOC-...",
  patientAddress: "0x...",
  patientName: "...",
  donorAddress: "0x...",
  donorName: "...",
  organType: "heart",
  urgencyLevel: "critical",
  compatibilityScore: 98,
  status: "pending",
  allocatedAt: ISODate(...),
  createdAt: ISODate(...),
  updatedAt: ISODate(...)
}
```

### Scenario 7: Real-Time Dashboard Updates

**Objective**: Verify dashboard updates automatically without page refresh

**Steps**:
1. Open doctor dashboard
2. In another browser window, perform actions:
   - Upload EHR record
   - Generate ZKP proof
   - Create allocation
3. Watch dashboard in first window

**Expected Results** (with 30-second auto-refresh):
- ✅ Stats numbers update automatically
- ✅ Recent Activity list updates
- ✅ New activities appear at top
- ✅ Timestamps update relatively
- ✅ No page flicker or reload
- ✅ Smooth updates

**Manual Verification**:
```bash
# Disable auto-refresh in settings
# Dashboard should NOT update

# Enable auto-refresh
# Dashboard should update every 30 seconds
```

### Scenario 8: Patient Dashboard Real-Time

**Objective**: Test patient dashboard with real blockchain integration

**Steps**:
1. Login as Patient
2. View Dashboard Overview
3. Check:
   - Donor pledge status
   - Organ requests
   - EHR records
   - Consent grants
   - Access logs
   - ZKP proofs

**Expected Results**:
- ✅ No mock data displayed
- ✅ Real data from MongoDB and blockchain
- ✅ Stats accurate
- ✅ Empty states show for no data
- ✅ Loading spinners show during fetch
- ✅ Error messages show for failures

### Scenario 9: Consent Management Flow

**Objective**: End-to-end consent request and grant flow

**Steps**:
1. Doctor requests consent
   - Click "Request Consent"
   - Enter patient address
   - Submit

2. Patient receives notification
   - WebSocket notification appears
   - Email notification received
   - Consent request visible in dashboard

3. Patient grants consent
   - Navigate to Consent Management
   - Click "Grant Access"
   - Confirm action

4. Doctor receives notification
   - WebSocket notification appears
   - Email notification received
   - Patient appears in authorized list

5. Doctor accesses EHR
   - Navigate to EHR Viewer
   - Select patient
   - View records

**Expected Results**:
- ✅ Complete flow works end-to-end
- ✅ All notifications delivered
- ✅ Consent recorded in database
- ✅ Access logs created
- ✅ Doctor can view patient records

## Performance Testing

### Load Testing

**Test 1: Dashboard Load Time**
- Open doctor dashboard
- Measure time to first render
- Expected: < 2 seconds

**Test 2: API Response Time**
```bash
# Test with curl
curl -X GET "http://localhost:5000/api/doctor/dashboard/stats" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -w "\nTime: %{time_total}s\n"

# Expected: < 500ms
```

**Test 3: WebSocket Connection**
- Measure time to establish WebSocket
- Expected: < 1 second

**Test 4: Multiple Concurrent Users**
- Open 5 browser windows
- Login different users
- All should work without lag

## Error Handling Testing

### Test Error Scenarios

**1. Network Failure**
- Disconnect internet
- Expected: Graceful error messages, no crashes

**2. Invalid Token**
- Use expired or invalid JWT
- Expected: 401 Unauthorized, redirect to login

**3. MongoDB Down**
- Stop MongoDB
- Expected: 500 errors, fallback to empty states

**4. WebSocket Disconnection**
- Kill WebSocket connection
- Expected: Auto-reconnect attempts (max 5)

**5. Email Service Failure**
- Invalid SMTP credentials
- Expected: Warning logged, operation continues

## Browser Compatibility

Test in multiple browsers:
- ✅ Chrome/Edge (Chromium)
- ✅ Firefox
- ✅ Safari (if on Mac)
- ✅ Mobile browsers

Check:
- ✅ WebSocket connection
- ✅ Browser notifications
- ✅ UI renders correctly
- ✅ No console errors

## Security Testing

**1. Authorization**
- Doctor cannot access patient-only endpoints
- Patient cannot access doctor-only endpoints
- Unauthenticated requests rejected

**2. Data Isolation**
- Doctor A cannot see Doctor B's notes
- Patients can only see their own data

**3. XSS Prevention**
- Test with `<script>alert('XSS')</script>` in note content
- Should be escaped/sanitized

## Checklist Summary

### ✅ API Endpoints
- [ ] GET /api/doctor/dashboard/stats
- [ ] GET /api/allocations/history
- [ ] POST /api/allocations
- [ ] GET /api/notes
- [ ] GET /api/notes/patient/:address
- [ ] POST /api/notes
- [ ] PUT /api/notes/:id
- [ ] DELETE /api/notes/:id

### ✅ WebSocket Events
- [ ] connection established
- [ ] consent:request
- [ ] consent:granted
- [ ] ehr:uploaded
- [ ] zkp:verified
- [ ] allocation:match

### ✅ Email Notifications
- [ ] Consent request email
- [ ] Consent granted email
- [ ] Organ allocation email (URGENT)

### ✅ Real-Time Features
- [ ] Dashboard auto-refresh
- [ ] WebSocket notifications
- [ ] Browser notifications
- [ ] Live stats updates

### ✅ CRUD Operations
- [ ] Create note
- [ ] Read notes
- [ ] Update note
- [ ] Delete note

### ✅ UI/UX
- [ ] Loading states
- [ ] Empty states
- [ ] Error messages
- [ ] Success alerts
- [ ] Responsive design

## Troubleshooting

### WebSocket Not Connecting
```bash
# Check backend logs
Should see: 🔌 WebSocket ready for real-time notifications

# Check frontend console
Should see: ✅ WebSocket connected

# If failing:
- Verify CORS settings
- Check port 5000 accessible
- Try polling transport
```

### Email Not Sending
```bash
# Check backend logs
Should see: 📧 Email service initialized

# If warning:
⚠️ Email service not configured

# Solution:
1. Add SMTP credentials to .env
2. Restart backend
3. Verify connection: ✓ Email service ready
```

### API 401 Unauthorized
```bash
# Check token in localStorage
localStorage.getItem('token')

# If missing or expired:
1. Login again
2. Token refreshes
3. Try API call again
```

### Dashboard Shows Empty
```bash
# Check API response
- Open Network tab
- Look for API calls
- Check response data

# If empty data:
1. Seed database with test data
2. Create test records via UI
3. Verify MongoDB has data
```

## Next Steps

After completing all tests:
1. Document any bugs found
2. Create test data seed scripts
3. Set up automated E2E tests (Cypress/Playwright)
4. Configure CI/CD pipeline
5. Deploy to staging environment

## Success Criteria

✅ All API endpoints return expected data  
✅ WebSocket notifications work reliably  
✅ Email notifications delivered (if configured)  
✅ No mock data in production code  
✅ Real-time updates work smoothly  
✅ CRUD operations persist to database  
✅ Error handling graceful  
✅ Performance acceptable (< 2s loads)  
✅ Security measures in place  
✅ Cross-browser compatible  

---

**Task 4 Testing Status**: Ready for execution  
**Last Updated**: October 26, 2025
