@echo off
setlocal
cd /d "%~dp0"

rem Examples: release.bat / release.bat 0.8.0 / release.bat -DryRun
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\release-desktop.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"

echo.
pause
exit /b %EXIT_CODE%
