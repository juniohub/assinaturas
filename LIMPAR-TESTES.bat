@echo off
title Limpar testes
cd /d "%~dp0"
echo Isto comeca uma lista nova, do numero 1.
echo As assinaturas atuais vao para uma copia dentro da pasta dados.
choice /c SN /m "Continuar"
if errorlevel 2 exit /b
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -like '*servidor.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
timeout /t 2 /nobreak >nul
if exist dados\assinaturas.db ren dados\assinaturas.db testes-%RANDOM%%RANDOM%.db
if exist dados\assinaturas.db (
  echo Nao consegui: feche a janela preta do abaixo-assinado e tente de novo.
  pause
  exit /b 1
)
call INICIAR.bat
