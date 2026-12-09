# EcoVision — Script de arranque en un comando para Windows (RNF-25)
Write-Host "Iniciando EcoVision (Backend FastAPI + Frontend React/Vite)..." -ForegroundColor Green

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; .\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"

Write-Host "Backend API Swagger: http://127.0.0.1:8000/docs" -ForegroundColor Cyan
Write-Host "Frontend EcoVision:  http://localhost:5173" -ForegroundColor Cyan
