@echo off
title Build TaskTuxedo
cd /d "%~dp0"
rem Builds TaskTuxedo.exe in the project folder with the .NET SDK, then starts it. "build.bat ci" only builds.
where dotnet >nul 2>nul
if errorlevel 1 (
  echo The .NET SDK was not found. Install version 9 or newer from https://dotnet.microsoft.com/download
  goto failed
)
dotnet publish TaskTuxedo.csproj -c Release -o bin\out -v q -nologo
if errorlevel 1 goto failed
rem A running TaskTuxedo would hold on to its file
if exist ..\TaskTuxedo.exe ..\TaskTuxedo.exe --quit
rem The app under its old name, so the new one can copy its objectives
if exist ..\SleeperState.exe ..\SleeperState.exe --quit
rem It needs a moment to let go, so the copy tries for ten seconds
set tries=0
:copy
copy /y bin\out\TaskTuxedo.exe ..\TaskTuxedo.exe >nul 2>nul
if not errorlevel 1 goto copied
set /a tries+=1
if %tries% geq 10 goto failed
ping -n 2 127.0.0.1 >nul
goto copy
:copied
if /i "%~1"=="ci" exit /b 0
start "" "%~dp0..\TaskTuxedo.exe"
exit /b 0
:failed
if /i "%~1"=="ci" exit /b 1
echo.
echo The build failed, see the messages above.
pause
exit /b 1
