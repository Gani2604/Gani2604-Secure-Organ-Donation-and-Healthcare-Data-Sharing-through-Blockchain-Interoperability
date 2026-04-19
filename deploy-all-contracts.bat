@echo off
echo ========================================
echo  MedLink - Deploy All Enhanced Contracts
echo ========================================
echo.

echo Step 1: Cleaning previous builds...
if exist build rmdir /s /q build
echo Done!
echo.

echo Step 2: Compiling all contracts...
call truffle compile
if %errorlevel% neq 0 (
    echo ERROR: Compilation failed!
    pause
    exit /b 1
)
echo Done!
echo.

echo Step 3: Deploying contracts to Ganache (GUI on port 7545)...
call truffle migrate --reset --network ganache_gui
if %errorlevel% neq 0 (
    echo ERROR: Deployment failed!
    pause
    exit /b 1
)
echo Done!
echo.

echo ========================================
echo  Deployment Complete!
echo ========================================
echo.
echo IMPORTANT: Copy the contract addresses from above and update:
echo   1. backend\.env
echo   2. frontend\.env
echo.
echo Contract addresses needed:
echo   - DonorRegistry
echo   - EHRRegistry
echo   - OrganAllocation
echo   - AccessControl (if separate deployment)
echo.
pause
