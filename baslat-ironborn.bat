@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js bulunamadi. Once Node.js kurup bu dosyayi yeniden calistirin.
  pause
  exit /b 1
)

if not exist "node_modules\vite\package.json" (
  echo Gerekli paketler kuruluyor...
  call npm install
  if errorlevel 1 (
    echo Paket kurulumu basarisiz oldu.
    pause
    exit /b 1
  )
)

echo IRONBORN baslatiliyor. Tarayici otomatik acilacak.
call npm run dev -- --host 0.0.0.0 --open
echo Oyun sunucusu kapandi.
pause
