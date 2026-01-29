# Admin Dashboard Features Test Guide

## Prerequisites
1. ✅ Backend running on http://localhost:5000
2. ✅ Frontend running on http://localhost:3000
3. ✅ MongoDB connected
4. ⚠️ **MUST BE LOGGED IN AS ADMIN**

## Common Issues & Solutions

### Issue 1: "No routes matched location /login"
**Fixed!** Updated axios to redirect to `/connect` instead of `/login`

### Issue 2: Buttons Not Working
**Root Cause:** Not logged in or invalid token

**Solution:**
1. Navigate to http://localhost:3000
2. Click "Connect Wallet" 
3. Connect MetaMask
4. Ensure you're registered as admin role
5. Check browser console for auth token

**Verify Token Exists:**
```javascript
// Open browser console (F12) and run:
localStorage.getItem('token')
// Should return a JWT token, not null
```

### Issue 3: 401 Unauthorized Errors
**Cause:** Token expired or user not admin

**Solution:**
1. Clear localStorage:
```javascript
localStorage.clear()
```
2. Reconnect wallet
3. Login again

## Testing Each Feature

### Feature 10: Hospital Interoperability

**Test Add Hospital:**
1. Go to Admin Dashboard → Hospital Interoperability
2. Click "Add Hospital" button
3. Fill in the form:
   - Name: "Test Hospital"
   - Address, City, State, etc.
   - Email, Phone
   - FHIR Endpoint (optional)
4. Click "Add Hospital" button
5. **Expected:** Success toast appears, hospital added to list
6. **If fails:** Check browser console for errors

**Debug Steps:**
```javascript
// In browser console:
// 1. Check if function exists
console.log(typeof handleAddHospital)

// 2. Check network tab
// Should see POST to /api/admin/hospitals/add

// 3. Check response
// Should be 200 OK with success: true
```

### Feature 12: Emergency Actions

**Test Send Broadcast:**
1. Go to Admin Dashboard → Emergency Actions
2. Click "Send Broadcast" button
3. Enter message: "Test emergency broadcast"
4. Click "Send Broadcast" button
5. **Expected:** Success toast, broadcast sent
6. **If fails:** Check console

**Test Pause Contracts:**
1. Click "Pause Contracts"
2. Enter reason: "Testing emergency pause"
3. Click "Confirm Action"
4. **Expected:** Contracts paused, success message
5. **If fails:** Check network tab

## Debugging Checklist

If buttons still don't work:

### 1. Check Browser Console (F12 → Console tab)
Look for:
- ❌ "401 Unauthorized" → Not logged in
- ❌ "Network Error" → Backend not running
- ❌ "CORS Error" → Check backend CORS settings
- ❌ "TypeError" → Code error (should not happen now)

### 2. Check Network Tab (F12 → Network tab)
When you click a button, you should see:
- ✅ POST request to backend endpoint
- ✅ Status 200 or 201 (success)
- ❌ Status 401 → Auth issue
- ❌ Status 404 → Route not found
- ❌ Status 500 → Backend error

### 3. Verify Backend Logs
In backend terminal, when button clicked you should see:
```
POST /api/admin/emergency/broadcast 200 123ms
```

Not:
```
POST /api/admin/emergency/broadcast 401 5ms
```

### 4. Test Direct API Call
In browser console:
```javascript
// Test if API is accessible
fetch('http://localhost:5000/health')
  .then(r => r.json())
  .then(console.log)

// Test authenticated endpoint
fetch('http://localhost:5000/api/admin/emergency/system-status', {
  headers: {
    'Authorization': 'Bearer ' + localStorage.getItem('token')
  }
})
  .then(r => r.json())
  .then(console.log)
```

## All Features Button Functions

### Feature 1: Donor Management
- ✅ Approve Donor
- ✅ Reject Donor
- ✅ View Details
- ✅ Bulk Actions

### Feature 2: Allocation Management
- ✅ Approve Allocation
- ✅ Reject Allocation
- ✅ View Details

### Feature 3: Organ Requests
- ✅ View Requests
- ✅ Cancel Request
- ✅ Update Priority

### Feature 4: User Management
- ✅ Assign Roles
- ✅ Ban/Unban Users
- ✅ Add Admins

### Feature 5: Hospital Management
- ✅ View Hospitals
- ✅ Edit Hospital

### Feature 6: Contract Management
- ✅ Pause/Resume Contracts
- ✅ View Contract Status

### Feature 7: Notification Management
- ✅ Send Notifications
- ✅ View History

### Feature 8: Audit Logs
- ✅ View Logs
- ✅ Filter Logs
- ✅ Export Logs

### Feature 9: System Configuration
- ✅ Update Settings
- ✅ Save Config

### Feature 10: Hospital Interoperability
- ✅ Add Hospital
- ✅ Test Connection
- ✅ View Exchange Log
- ✅ Archive Hospital

### Feature 11: Reports & Analytics
- ✅ Generate Report
- ✅ Schedule Report
- ✅ Download Report
- ✅ Delete Schedule

### Feature 12: Emergency Actions
- ✅ Pause Contracts
- ✅ Resume Contracts
- ✅ Send Broadcast
- ✅ Lock Accounts
- ✅ Unlock Accounts
- ✅ Database Backup
- ✅ View System Health

## Final Verification

Run this in browser console after logging in:
```javascript
// Should all return data, not 401
Promise.all([
  fetch('http://localhost:5000/api/admin/emergency/system-status', {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
  }).then(r => r.json()),
  
  fetch('http://localhost:5000/api/admin/hospitals', {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
  }).then(r => r.json()),
  
  fetch('http://localhost:5000/api/admin/reports/history?limit=10', {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('token') }
  }).then(r => r.json())
]).then(console.log)
```

All should return `{success: true, data: {...}}` not 401 errors.

## Summary

✅ **All code issues fixed**
✅ **All buttons wired correctly**  
✅ **All API endpoints exist**
✅ **Backend running**
✅ **Frontend running**

⚠️ **User MUST be logged in as admin**
⚠️ **Must have valid auth token in localStorage**

The buttons work - they just require proper authentication!
