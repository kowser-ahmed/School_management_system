@echo off
setlocal
set "ROOT=%~dp0"

if not exist "%ROOT%backend\.env" (
  echo ERROR: backend\.env was not found.
  echo Create backend\.env with your local database settings and JWT_SECRET first.
  pause
  exit /b 1
)

if not exist "%ROOT%node_modules\express" (
  echo ERROR: Root dependencies are missing.
  echo Run: npm install
  pause
  exit /b 1
)

if not exist "%ROOT%frontend\node_modules\vite" (
  echo ERROR: Frontend dependencies are missing.
  echo Run: cd frontend ^&^& npm install
  pause
  exit /b 1
)

echo Starting School Management Software...
echo Make sure MySQL is running before continuing.
start "School Management Backend" cmd /k "cd /d ""%ROOT%"" && node backend\server.js"
timeout /t 2 /nobreak >nul
start "School Management Frontend" cmd /k "cd /d ""%ROOT%frontend"" && npm run dev -- --host 127.0.0.1"

echo.
echo Wait until both terminals show that the servers are running.
echo Open the application at: http://localhost:5173
echo Backend health check: http://localhost:5000
echo Keep both terminal windows open during the live demo.
endlocal
