@echo off
title Commit SleeperState
cd /d "%~dp0.."
git config --global credential.https://github.com.username AntreasKouloumis
git config --global user.name "Antreas Kouloumis"
git config --global user.email 43204793+AntreasKouloumis@users.noreply.github.com
echo Committing SleeperState as AntreasKouloumis
echo.
git status --short
echo.
call "%~dp0..\..\Commit Message.bat" "%CD%"
if "%MSG%"=="" goto push
git add -A
git commit -m "%MSG%"
:push
git push -u origin main
git push --tags
:end
echo.
pause
