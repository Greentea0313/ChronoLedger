@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

set "VERSION=%~1"
if "%VERSION%"=="" (
  set /p "VERSION=배포 릴리즈 버전을 입력하세요 (예: 0.3.4): "
)

if "%VERSION%"=="" (
  echo [오류] 버전이 입력되지 않았습니다.
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\release-desktop.ps1" -Version "%VERSION%"
set "EXIT_CODE=%ERRORLEVEL%"

echo.
if "%EXIT_CODE%"=="0" (
  echo [완료] main 푸시 및 desktop-v%VERSION% 릴리스 태그 푸시가 완료되었습니다.
) else (
  echo [실패] 릴리스 작업이 중단되었습니다. ^(코드: %EXIT_CODE%^)
)
pause
exit /b %EXIT_CODE%
