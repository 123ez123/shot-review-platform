@echo off
setlocal
cd /d "%~dp0"
start "Shot Review Backend" cmd /k "cd backend && npm run dev"
start "Shot Review Frontend" cmd /k "cd frontend && npm run dev"
echo Backend: http://localhost:3101
echo Frontend: http://localhost:5177
endlocal
