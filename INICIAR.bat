@echo off
title Abaixo-assinado
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)
echo Encerrando a versao anterior desta pagina, se estiver aberta...
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -like '*servidor.js*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3000"
node servidor.js
echo.
echo O programa parou. Se apareceu EADDRINUSE acima, reinicie o computador e abra este arquivo de novo.
pause
