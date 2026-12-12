@echo off
REM ===================================================================
REM  Mis Finanzas - inicia la app en tu PC
REM  Doble clic (o en el icono del escritorio) y se abre sola en el
REM  navegador. Para detenerla, cierra esta ventana.
REM
REM  La ventana muestra la direccion exacta para abrirla en el celular
REM  y deja lista la sincronizacion: lo que registres en el celular llega
REM  solo a esta PC cuando esten en la misma red wifi.
REM ===================================================================
setlocal
cd /d "%~dp0"

REM --- Node.js hace falta para servir la app y para la sincronizacion ---
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   No se encontro Node.js en esta PC.
  echo   Se necesita para servir la app y para la sincronizacion con el celular.
  echo.
  pause
  exit /b 1
)

REM --- Puerto: se usa el 8000 y, si esta ocupado, el siguiente que este libre ---
set "PUERTO=8000"
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "$p=8000; while ($p -lt 8100) { if (-not (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)) { break }; $p++ }; $p"`) do set "PUERTO=%%p"

echo.
echo   Mis Finanzas se esta abriendo en el navegador...
echo.

REM --- Abre el navegador 2 segundos despues, para que el servidor ya este listo ---
start "" /min cmd /c "timeout /t 2 >nul & start "" http://localhost:%PUERTO%"

node servidor.js --puerto %PUERTO%
if errorlevel 1 (
  echo.
  echo   El servidor se detuvo. Cierra esta ventana para terminar.
  pause
)
endlocal
