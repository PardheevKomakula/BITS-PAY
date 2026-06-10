@echo off
echo ========================================
echo BITS PAY Backend Server Startup
echo ========================================
echo.

echo Checking network configuration...
node scripts/network_diagnostic.js

echo.
echo ========================================
echo Starting server...
echo ========================================
echo.

npm start