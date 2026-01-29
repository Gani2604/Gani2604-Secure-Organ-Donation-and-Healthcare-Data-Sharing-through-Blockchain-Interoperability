@echo off
echo ===========================================
echo    MedLink Ganache Setup - Quick Start
echo ===========================================
echo.

echo 📋 GANACHE SETUP CHECKLIST:
echo 1. Ganache GUI should be running on port 7545
echo 2. Workspace should have Network ID 5777
echo 3. At least 3 accounts with 100 ETH each
echo 4. Project linked to Ganache workspace
echo.

echo 🚀 Starting MedLink deployment...
echo.

echo ⚡ Step 1: Compiling contracts...
call npm run compile
if %errorlevel% neq 0 (
    echo ❌ Compilation failed!
    pause
    exit /b 1
)

echo.
echo ⚡ Step 2: Deploying to Ganache GUI...
call npm run deploy:ganache-gui
if %errorlevel% neq 0 (
    echo ❌ Deployment failed!
    pause
    exit /b 1
)

echo.
echo ⚡ Step 3: Verifying deployment...
call npm run verify:deployment
if %errorlevel% neq 0 (
    echo ❌ Verification failed!
    pause
    exit /b 1
)

echo.
echo ⚡ Step 4: Testing transactions...
call npm run test:transactions
if %errorlevel% neq 0 (
    echo ❌ Transaction testing failed!
    pause
    exit /b 1
)

echo.
echo ===========================================
echo ✅ SETUP COMPLETE! 
echo ===========================================
echo.
echo 🎉 Your MedLink blockchain is ready!
echo.
echo 📋 NEXT STEPS:
echo 1. Check Ganache GUI for deployed contracts
echo 2. Import account private keys to MetaMask
echo 3. Update frontend with contract addresses
echo 4. Start the frontend development server
echo.
echo 💡 TIP: Keep Ganache running to maintain blockchain state
echo.
pause