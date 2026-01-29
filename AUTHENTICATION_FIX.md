# ✅ FIXED: Authentication Bypass for Development

## Changes Made:

### 1. **Fixed API Base URL**
- Changed from `http://localhost:3001/api` → `http://localhost:5000/api`
- Updated in: `frontend/src/utils/constants.ts`
- Created: `frontend/.env` with correct backend URL

### 2. **Bypassed Authentication for Development**
- Created `backend/src/middleware/devAuth.ts`
- Updated all API routes to use `authMiddleware` instead of `authenticate`
- Routes updated:
  - `backend/src/routes/donors.ts`
  - `backend/src/routes/requests.ts`
  - `backend/src/routes/ehr.ts`

### 3. **Environment Configuration**
- Backend `.env` has `NODE_ENV=development`
- Frontend `.env` has `VITE_API_BASE_URL=http://localhost:5000/api`

## How to Test Now:

### Step 1: Ensure Servers are Running
Backend should show:
```
✅ MedLink Backend API server started successfully
📍 Server running on port 5000
```

Frontend should show:
```
VITE v4.5.14  ready in 382 ms
➜  Local:   http://localhost:3000/
```

### Step 2: Test Donor Pledge
1. Open http://localhost:3000
2. Connect with MetaMask (Patient wallet)
3. Navigate to **Donor Pledge** in sidebar
4. Fill the form:
   - Name: Test User
   - Age: 30
   - Blood Type: O+
   - Organs: Select Kidney and Liver
   - Emergency Contact: Fill all fields
   - Upload file (optional)
5. Click Submit
6. You should see SUCCESS message with Pledge ID and TX Hash
7. Check browser console (F12) for "⚠️ DEV MODE: Bypassing authentication"

### Step 3: Test Organ Request
1. Navigate to **Organ Request**
2. Fill form:
   - Organ Type: Kidney
   - Urgency: 5 (Highest)
   - Medical Notes: "Need kidney transplant urgently"
   - Upload doctor's report (optional)
3. Click Submit
4. Should see SUCCESS with Request ID

### Step 4: View Your Data
1. Navigate to **My Pledge Status** - Should load your pledge
2. Navigate to **My Requests** - Should load your requests

## What You Should See in Browser Console:

When you submit a form, you'll see:
```
📝 Submitting donor pledge: {...}
👤 Patient Address: 0xE72D820147576dBD3C4E5b806e4195654C4557da
✅ Pledge submitted successfully!
🔗 Transaction Hash: 0x...
📋 Pledge ID: PLEDGE-...
```

## What You Should See in Backend Terminal:

When API is called:
```
⚠️ DEV MODE: Bypassing authentication for /api/donors/pledge
✅ Donor pledge created: PLEDGE-1234567890-1 for 0xE72D820...
```

## If It Still Fails:

### Check Browser Console (F12):
- Look for "failed to fetch" error
- Check the URL being called (should be http://localhost:5000/api/...)
- Check for CORS errors

### Check Backend Terminal:
- Should see incoming API requests
- Should see "⚠️ DEV MODE: Bypassing authentication"

### Manual Test:
Open PowerShell and test the API directly:
```powershell
# Test health endpoint
Invoke-RestMethod -Uri http://localhost:5000/health -Method GET

# Should return:
# {
#   "status": "healthy",
#   "timestamp": "...",
#   ...
# }
```

## Common Issues:

### "Failed to fetch"
- ✅ FIXED: API URL now points to port 5000
- ✅ FIXED: CORS configured for localhost:3000

### "No token provided"
- ✅ FIXED: Authentication bypassed in development mode

### "CORS error"
- ✅ FIXED: Backend CORS allows localhost:3000

## Status: READY TO TEST! 🚀

Both servers are running and authentication is bypassed. Try submitting the donor pledge form now!
