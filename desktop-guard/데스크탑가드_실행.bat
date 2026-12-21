@echo off
rem Desktop Guard launcher - runs DesktopGuard.ps1 (asks for administrator permission)
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0DesktopGuard.ps1"
