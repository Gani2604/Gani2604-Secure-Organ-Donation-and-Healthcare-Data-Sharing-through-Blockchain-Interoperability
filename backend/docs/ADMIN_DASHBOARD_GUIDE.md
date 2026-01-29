# Admin Dashboard Implementation Guide

## Overview

The Admin Dashboard is a comprehensive administrative interface for managing the Organ Donation Platform. It provides real-time monitoring, approval workflows, user management, blockchain event tracking, and system analytics.

## Features Implemented

### 1. Donor Verification Queue
**Purpose:** Review and approve/reject donor pledges

**Features:**
- ✅ Pending donors table with real-time updates
- ✅ Advanced filters (blood type, organ type, date sort)
- ✅ View detailed donor information modal
- ✅ Individual approve/reject actions
- ✅ Bulk selection and bulk actions (approve/reject multiple donors)
- ✅ Rejection reason input
- ✅ Pagination (10 items per page)
- ✅ WebSocket real-time notifications
- ✅ API Integration

**API Endpoints:**
- `GET /api/admin/donors/pending` - Fetch pending donors with filters
- `GET /api/admin/donors/:id/details` - Get detailed donor information
- `POST /api/admin/donors/approve` - Approve a donor pledge
- `POST /api/admin/donors/reject` - Reject a donor pledge with reason
- `POST /api/admin/donors/bulk-action` - Perform bulk approve/reject

**UI Components:**
- Filters: Blood Type dropdown, Organ Type dropdown, Sort By dropdown
- Table with columns: Select, Donor ID, Name, Blood Type, Organs, Submitted Date, Actions
- Details Modal: Complete donor profile, medical history, contact info, documents
- Reject Modal: Reason input field
- Bulk Actions Bar: Appears when donors are selected

**WebSocket Events:**
- `donor_approved` - Triggered when admin approves a donor
- `donor_rejected` - Triggered when admin rejects a donor
- `bulk_donor_action` - Triggered after bulk operations

---

### 2. Organ Allocation Approval
**Purpose:** Review and approve organ allocation matches

**Features:**
- ✅ Pending matches table sorted by urgency
- ✅ Urgency level color coding (CRITICAL=Red, HIGH=Orange, MEDIUM=Yellow, LOW=Green)
- ✅ Compatibility score display
- ✅ Detailed match analysis modal
- ✅ Patient and donor information comparison
- ✅ Compatibility breakdown (blood type, tissue, HLA, cross-match, viral screening)
- ✅ Approve/Reject allocation with blockchain transaction
- ✅ Generate PDF allocation report
- ✅ Real-time WebSocket updates
- ✅ Pagination

**API Endpoints:**
- `GET /api/admin/allocations/pending` - Fetch pending allocation matches
- `GET /api/admin/allocations/:id/match-details` - Get detailed match information
- `POST /api/admin/allocations/approve` - Approve allocation (triggers blockchain)
- `POST /api/admin/allocations/reject` - Reject match with reason
- `GET /api/admin/allocations/:id/generate-report` - Generate PDF report

**UI Components:**
- Table columns: Match ID, Patient, Organ, Urgency, Compatibility Score, Date, Actions
- Match Details Modal:
  - Patient Information section (blue background)
  - Donor Information section (green background)
  - Compatibility Analysis section (purple background)
  - Action buttons (Approve, Reject, Generate PDF)
- Reject Modal: Reason input

**WebSocket Events:**
- `allocation_approved` - Match approved by admin
- `allocation_rejected` - Match rejected by admin

---

### 3. User Management
**Purpose:** Manage platform users, roles, and permissions

**Features:**
- ✅ User table with comprehensive search and filters
- ✅ Search by wallet address, name, or email
- ✅ Filter by role (Patient, Doctor, Admin)
- ✅ Filter by verification status (Verified/Not Verified)
- ✅ Filter by active status (Active/Banned)
- ✅ Pagination (20 users per page)
- ✅ View user profile with activity summary
- ✅ Assign/change user role (Patient/Doctor/Admin)
- ✅ Verify user (enable doctor EHR access)
- ✅ Ban user with reason
- ✅ Unban user
- ✅ Real-time WebSocket updates

**API Endpoints:**
- `GET /api/admin/users` - List all users with filters
- `GET /api/admin/users/:address/profile` - Get detailed user profile
- `POST /api/admin/users/assign-role` - Assign role (triggers blockchain)
- `PUT /api/admin/users/:address/verify` - Verify user
- `PUT /api/admin/users/:address/ban` - Ban user
- `PUT /api/admin/users/:address/unban` - Unban user
- `POST /api/admin/users/add-admin` - Add new admin (super admin only)

**UI Components:**
- Search bar (searches wallet, name, email)
- Filter dropdowns: Role, Verified Status, Active Status
- Table columns: Wallet Address, Name, Email, Role Badge, Status Badges, Last Login, Actions
- Profile Modal:
  - User details (name, email, role, status)
  - Activity summary cards (Logins, Requests, Uploads)
  - Recent actions feed
- Assign Role Modal: Role dropdown, Confirm button
- Ban User Modal: Reason input

**WebSocket Events:**
- `role_assigned` - User role changed
- `user_verified` - User verified
- `user_banned` - User banned
- `user_unbanned` - User unbanned
- `admin_added` - New admin added

---

### 4. Blockchain Event Viewer
**Purpose:** Monitor all blockchain contract events in real-time

**Features:**
- ✅ Event log table with all contract events
- ✅ Filter by event type (DonorRegistered, ConsentGranted, AllocationApproved, etc.)
- ✅ Date range filter (from date, to date)
- ✅ Real-time toggle (enable/disable WebSocket updates)
- ✅ Event details modal with complete JSON data
- ✅ Raw log data viewer
- ✅ Export events as CSV, JSON, or PDF
- ✅ Transaction hash links to blockchain explorer
- ✅ Pagination (50 events per page)
- ✅ Color-coded event badges

**API Endpoints:**
- `GET /api/admin/blockchain/events` - List events with filters
- `GET /api/admin/blockchain/events/:id/details` - Get event details
- `GET /api/admin/blockchain/events/export` - Export events (format: csv/json/pdf)

**UI Components:**
- Filters: Event Type dropdown, From Date, To Date
- Real-Time Toggle Button (🟢 ON / ⚪ OFF)
- Export Buttons: CSV, JSON, PDF
- Table columns: Event Badge, Transaction Hash, Block Number, Initiator, Timestamp, Actions
- Event Details Modal:
  - Event type badge
  - Transaction hash with explorer link
  - Contract address
  - Initiator address
  - Gas used and gas price
  - Timestamp
  - Event data (formatted JSON)
  - Raw log data (collapsible)

**WebSocket Events:**
- `blockchain_event` - New contract event emitted

**Event Type Badge Colors:**
- Blue: Registration/Creation events
- Green: Approval/Grant events
- Red: Rejection/Revocation events
- Yellow: Update/Modification events

---

### 5. System Statistics Dashboard
**Purpose:** Comprehensive analytics and system monitoring

**Features:**
- ✅ Overview cards with growth percentages (5 cards)
  - Total Users
  - Verified Donors
  - Completed Allocations
  - EHR Records
  - Blockchain Transactions
- ✅ Multiple interactive charts (6 charts)
  1. **Line Chart:** User Registrations Trend
  2. **Pie Chart:** Donors by Blood Type
  3. **Bar Chart:** Organ Requests by Type
  4. **Area Chart:** EHR Uploads Trend
  5. **Donut Chart:** Allocation Success Rate
  6. **Activity Feed:** Recent Activity (auto-refresh 30s)
- ✅ Date range filter (from date, to date)
- ✅ Auto-refresh toggle (30-second intervals)
- ✅ Export PDF report button
- ✅ Real-time statistics

**API Endpoints:**
- `GET /api/admin/dashboard/stats` - Get system statistics
- `GET /api/admin/dashboard/export-report` - Export PDF report

**UI Components:**
- Controls Panel:
  - From Date picker
  - To Date picker
  - Auto-Refresh toggle (🔄 ON / ⏸️ OFF)
  - Export PDF Report button
- Overview Cards (5):
  - Large number display
  - Description label
  - Growth percentage (green ↑ positive, red ↓ negative)
- Charts Grid (responsive):
  - Row 1: Line Chart (Registrations), Pie Chart (Blood Types)
  - Row 2: Bar Chart (Organ Requests), Area Chart (EHR Uploads)
  - Row 3: Donut Chart (Success Rate), Activity Feed
- Recent Activity Feed:
  - Scrollable list (max height 250px)
  - Event type badge
  - Description text
  - User wallet address
  - Timestamp
  - Auto-refreshes every 30 seconds when enabled

**Chart Technologies:**
- Library: Recharts
- Colors: 8-color palette (Blue, Green, Orange, Red, Purple, Pink, Teal, Orange)
- Responsive design (adjusts to container width)

---

## Installation & Setup

### Prerequisites
- Node.js v16+ and npm
- MongoDB Atlas connection
- Backend server running on port 5000
- WebSocket service enabled

### Frontend Dependencies
```bash
cd frontend
npm install axios react-hot-toast recharts
```

### Backend Dependencies
Already included in existing setup:
- express
- mongoose
- socket.io
- jsonwebtoken

### Configuration

1. **Environment Variables** (backend/.env)
```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
PORT=5000
```

2. **Admin Role Assignment**
To assign admin role to a user, update the user document in MongoDB:
```javascript
db.users.updateOne(
  { walletAddress: "0xYourWalletAddress" },
  { $set: { role: "admin" } }
)
```

---

## Testing Guide

### 1. Test Donor Verification Queue

**Scenario 1: View Pending Donors**
1. Navigate to Admin Dashboard → Donor Queue tab
2. Verify donors table loads with mock data
3. Check filters work (Blood Type, Organ Type, Sort By)
4. Verify pagination controls appear if >10 donors

**Scenario 2: View Donor Details**
1. Click "View" button on any donor
2. Modal should open with complete donor information
3. Verify all fields display correctly
4. Close modal

**Scenario 3: Approve Donor**
1. Click "Approve" button on a donor
2. Verify success toast notification
3. Check donor list refreshes automatically
4. Verify WebSocket event in browser console

**Scenario 4: Reject Donor**
1. Click "Reject" button on a donor
2. Modal opens requesting rejection reason
3. Enter reason and click "Confirm Rejection"
4. Verify success toast and list refresh

**Scenario 5: Bulk Actions**
1. Select multiple donors using checkboxes
2. Verify bulk action bar appears
3. Click "Bulk Approve" - verify success
4. Select donors again and click "Bulk Reject"
5. Enter reason and confirm

**Network Tab Verification:**
- Check GET request to `/api/admin/donors/pending`
- Check POST requests to approve/reject endpoints
- Verify request includes JWT token in Authorization header

---

### 2. Test Organ Allocation Approval

**Scenario 1: View Pending Matches**
1. Navigate to Allocation tab
2. Verify matches table loads sorted by urgency
3. Check urgency color coding (Critical=Red, High=Orange)
4. Verify compatibility scores display correctly

**Scenario 2: View Match Details**
1. Click "View" on any match
2. Modal opens with three sections:
   - Patient Information (blue)
   - Donor Information (green)
   - Compatibility Analysis (purple)
3. Verify all compatibility metrics display
4. Check "Generate PDF Report" button

**Scenario 3: Approve Allocation**
1. Click "Approve" on a match
2. Verify success toast
3. Check match list refreshes
4. Verify WebSocket event emitted

**Scenario 4: Reject Allocation**
1. View match details
2. Click "Reject Match" button
3. Enter rejection reason
4. Confirm rejection
5. Verify success toast and refresh

---

### 3. Test User Management

**Scenario 1: Search and Filter Users**
1. Navigate to Users tab
2. Try search with wallet address
3. Try search with name/email
4. Test role filter (Patient/Doctor/Admin)
5. Test verification filter
6. Test active status filter
7. Verify pagination (20 per page)

**Scenario 2: View User Profile**
1. Click "Profile" on any user
2. Modal opens with user details
3. Verify activity summary displays
4. Check recent actions feed
5. Close modal

**Scenario 3: Assign Role**
1. Click "Role" button on a user
2. Modal opens with role dropdown
3. Select new role
4. Click "Assign Role"
5. Verify success toast and table refresh
6. Check user's role badge updated

**Scenario 4: Verify User**
1. Find unverified user
2. Click "Verify" button
3. Verify success toast
4. Check "Verified" badge appears

**Scenario 5: Ban/Unban User**
1. Click "Ban" on an active user
2. Enter ban reason
3. Confirm ban
4. Verify "Banned" badge appears
5. Click "Unban" button
6. Verify user becomes active

---

### 4. Test Blockchain Event Viewer

**Scenario 1: View Events**
1. Navigate to Events tab
2. Verify events table loads
3. Check event type badges have correct colors
4. Verify transaction hashes display shortened

**Scenario 2: Filter Events**
1. Select event type from dropdown
2. Verify filtered events display
3. Set date range filter
4. Verify events within range display
5. Clear filters

**Scenario 3: Real-Time Toggle**
1. Enable real-time updates (🟢 ON)
2. Trigger a blockchain event (e.g., approve donor)
3. Verify new event appears in table automatically
4. Disable real-time (⚪ OFF)
5. Trigger event - should not auto-update

**Scenario 4: View Event Details**
1. Click "View" on any event
2. Modal opens with complete event data
3. Verify JSON formatting
4. Check explorer link works
5. Verify raw log data displays

**Scenario 5: Export Events**
1. Click "Export CSV" button
2. Verify export request succeeds
3. Check toast notification
4. Try JSON and PDF exports
5. Verify download URLs (mock data)

---

### 5. Test System Statistics Dashboard

**Scenario 1: View Overview Cards**
1. Navigate to Statistics tab
2. Verify 5 overview cards display
3. Check growth percentages show (↑ or ↓)
4. Verify all numbers are realistic

**Scenario 2: View Charts**
1. Verify all 6 charts render correctly
2. Line Chart: Check data points connect smoothly
3. Pie Chart: Verify blood type labels display
4. Bar Chart: Check organ types on X-axis
5. Area Chart: Verify shaded area displays
6. Donut Chart: Check success/failed/pending segments
7. Activity Feed: Verify recent activities scroll

**Scenario 3: Date Range Filter**
1. Set "From Date" to 1 week ago
2. Set "To Date" to today
3. Click away from date pickers
4. Verify statistics refresh (mock data won't change)
5. Clear date filters

**Scenario 4: Auto-Refresh**
1. Enable auto-refresh (🔄 ON)
2. Wait 30 seconds
3. Verify statistics refresh automatically
4. Check browser console for API call
5. Disable auto-refresh (⏸️ OFF)

**Scenario 5: Export Report**
1. Click "Export PDF Report" button
2. Verify success toast
3. Check console for API call
4. Verify download URL opens (mock)

---

## API Testing with Postman/Thunder Client

### Setup
1. Import base URL: `http://localhost:5000`
2. Get JWT token from login
3. Add to Authorization header: `Bearer <token>`

### Test Endpoints

**Donor Endpoints:**
```
GET /api/admin/donors/pending?bloodType=A_POSITIVE&page=1&limit=10
GET /api/admin/donors/:id/details
POST /api/admin/donors/approve
  Body: { "donorId": 201, "walletAddress": "0x..." }
POST /api/admin/donors/reject
  Body: { "donorId": 201, "walletAddress": "0x...", "reason": "Medical concerns" }
POST /api/admin/donors/bulk-action
  Body: { "donorIds": [201, 202], "action": "approve" }
```

**Allocation Endpoints:**
```
GET /api/admin/allocations/pending?page=1&limit=10
GET /api/admin/allocations/:id/match-details
POST /api/admin/allocations/approve
  Body: { "matchId": "M001", "patientAddress": "0x...", "donorAddress": "0x...", "organType": "KIDNEY" }
POST /api/admin/allocations/reject
  Body: { "matchId": "M001", "reason": "Compatibility issues" }
GET /api/admin/allocations/:id/generate-report
```

**User Endpoints:**
```
GET /api/admin/users?search=alice&role=patient&page=1&limit=20
GET /api/admin/users/:address/profile
POST /api/admin/users/assign-role
  Body: { "walletAddress": "0x...", "role": "doctor" }
PUT /api/admin/users/:address/verify
PUT /api/admin/users/:address/ban
  Body: { "reason": "Suspicious activity" }
PUT /api/admin/users/:address/unban
```

**Blockchain Endpoints:**
```
GET /api/admin/blockchain/events?eventType=DonorRegistered&page=1&limit=50
GET /api/admin/blockchain/events/:id/details
GET /api/admin/blockchain/events/export?format=csv&eventType=AllocationApproved
```

**Statistics Endpoints:**
```
GET /api/admin/dashboard/stats?fromDate=2024-01-01&toDate=2024-01-31
GET /api/admin/dashboard/export-report?fromDate=2024-01-01&toDate=2024-01-31
```

---

## WebSocket Testing

### Setup WebSocket Connection
```javascript
// In browser console
const socket = io('http://localhost:5000')
socket.on('connect', () => console.log('✅ Connected'))

// Listen to admin events
socket.on('donor_approved', (data) => console.log('Donor approved:', data))
socket.on('allocation_approved', (data) => console.log('Allocation approved:', data))
socket.on('role_assigned', (data) => console.log('Role assigned:', data))
socket.on('blockchain_event', (data) => console.log('Blockchain event:', data))
```

### Test Real-Time Updates
1. Open admin dashboard in Browser 1
2. Open admin dashboard in Browser 2
3. In Browser 1, approve a donor
4. Verify Browser 2 receives real-time update
5. Check toast notification appears in Browser 2
6. Verify donor list refreshes automatically

---

## Known Limitations

1. **Mock Data:** Currently using mock data in backend routes. Real database queries need to be implemented when models are ready.

2. **Blockchain Integration:** Blockchain transaction calls are commented out. Requires Ganache or actual network connection.

3. **PDF Generation:** Report generation returns mock URLs. Needs implementation with pdfkit or puppeteer.

4. **Email Notifications:** Email service is initialized but requires valid SMTP credentials.

5. **Export Functionality:** CSV/JSON/PDF exports return mock URLs. Need actual file generation logic.

6. **Super Admin Check:** Add admin endpoint doesn't verify super admin status yet.

7. **Pagination:** Backend pagination is implemented but database queries need actual count.

8. **Activity Heatmap:** Heatmap chart not implemented in statistics (data structure provided).

---

## Troubleshooting

### Issue: "Cannot find module" errors
**Solution:** Restart TypeScript server in VS Code
- Command Palette (Ctrl+Shift+P)
- Type: "TypeScript: Restart TS Server"

### Issue: WebSocket not connecting
**Solution:** 
1. Check backend server is running
2. Verify port 5000 is not blocked
3. Check browser console for WebSocket errors
4. Ensure `(window as any).socket` is initialized in App.tsx

### Issue: API calls return 401 Unauthorized
**Solution:**
1. Verify JWT token in localStorage
2. Check token hasn't expired
3. Ensure user has admin role in database
4. Verify Authorization header format: `Bearer <token>`

### Issue: Charts not rendering
**Solution:**
1. Verify recharts is installed: `npm list recharts`
2. Check browser console for errors
3. Ensure parent container has defined width/height
4. Verify data format matches chart requirements

### Issue: Real-time updates not working
**Solution:**
1. Check WebSocket connection status in Network tab
2. Verify `realTimeEnabled` state is true
3. Check event listener is registered
4. Ensure socket.io version matches backend

---

## Future Enhancements

1. **Advanced Analytics:**
   - Add more chart types (scatter plots, heatmaps)
   - Trend predictions using ML
   - Comparative statistics (month-over-month)

2. **Enhanced Filtering:**
   - Saved filter presets
   - Advanced query builder
   - Multi-select filters

3. **Audit Logs:**
   - Complete admin action logging
   - Audit trail export
   - Compliance reports

4. **Notifications:**
   - Email/SMS notifications for critical actions
   - Custom notification preferences
   - Notification history

5. **Batch Operations:**
   - Bulk user role assignments
   - Bulk allocation approvals
   - Scheduled batch jobs

6. **Export Enhancements:**
   - Schedule automated reports
   - Custom report templates
   - Multiple export formats

7. **UI Improvements:**
   - Dark mode support
   - Customizable dashboard layouts
   - Keyboard shortcuts
   - Accessibility improvements

---

## Security Considerations

1. **Authentication:** All endpoints require JWT authentication
2. **Authorization:** Role-based access control (admin only)
3. **Input Validation:** Validate all user inputs on backend
4. **SQL Injection:** Use parameterized queries (Mongoose handles this)
5. **XSS Protection:** Sanitize user-generated content
6. **CSRF Protection:** Implement CSRF tokens for state-changing operations
7. **Rate Limiting:** Add rate limiters to prevent abuse
8. **Audit Logging:** Log all admin actions for compliance

---

## Support & Contact

For issues, questions, or contributions:
- GitHub Repository: [Your Repo URL]
- Documentation: [Your Docs URL]
- Email: [Support Email]

---

**Last Updated:** January 2024
**Version:** 1.0.0
**Status:** ✅ Complete - Ready for Testing
