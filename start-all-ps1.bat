@echo off
REM Wrapper to run start-all.ps1 with bypass execution policy
REM This allows the PowerShell script to run when double-clicked

powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-all.ps1"
