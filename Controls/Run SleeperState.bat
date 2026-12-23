@echo off
rem Starts the Windows app, or the page in the browser while the app is not built yet
if exist "%~dp0..\SleeperState.exe" (start "" "%~dp0..\SleeperState.exe") else (start "" "%~dp0..\index.html")
