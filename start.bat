@echo off
chcp 65001 >nul
cd /d "%~dp0"
set PORT=8080
echo ==========================================
echo   Project 3 Kingdoms - City Ledger
echo   http://localhost:%PORT%
echo   (ปิดหน้าต่างนี้เพื่อหยุดเซิร์ฟเวอร์)
echo ==========================================

where python >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:%PORT%/
  python -m http.server %PORT% --bind 127.0.0.1
  goto :eof
)

where py >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:%PORT%/
  py -m http.server %PORT% --bind 127.0.0.1
  goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
  start "" http://localhost:%PORT%/
  npx -y http-server -p %PORT% -a 127.0.0.1 -c-1
  goto :eof
)

echo ไม่พบ Python หรือ Node.js - เปิดไฟล์ index.html โดยตรงแทน
start "" "%~dp0index.html"
pause
