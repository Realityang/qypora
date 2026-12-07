@echo off
set "TYPORA_QUESTIONS_SCRIPT=%~dp0install.ps1"
powershell -NoProfile -Command "Start-Process powershell -Verb RunAs -ArgumentList ('-NoExit -NoProfile -ExecutionPolicy Bypass -File ' + [char]34 + $env:TYPORA_QUESTIONS_SCRIPT + [char]34)"
