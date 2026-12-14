@echo off
chcp 65001 >nul
setlocal
rem The probe runs under the installed Evermist itself, as Node: nothing else needs installing.
set "EXE=%LOCALAPPDATA%\Programs\Evermist\Evermist.exe"
if not exist "%EXE%" set "EXE=%ProgramFiles%\Evermist\Evermist.exe"
if not exist "%EXE%" (
  echo Evermist не найден там, куда его ставит установщик.
  set /p "EXE=Перетащи сюда Evermist.exe и нажми Enter: "
)
set "EXE=%EXE:"=%"
if not exist "%EXE%" (
  echo Файл не найден: %EXE%
  pause
  exit /b 1
)
set ELECTRON_RUN_AS_NODE=1
"%EXE%" "%~dp0probe.js" --app "%EXE%"
set ELECTRON_RUN_AS_NODE=
if errorlevel 1 pause
