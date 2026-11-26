@echo off
title Nexora OCR Worker (Port 4007)
cd /d "%~dp0.."
echo Demarrage du worker OCR Nexora Next Vision (liberation auto du port 4007 + pre-chauffage des modeles)...
npm --prefix backend run documents:worker -w exam-submission-service
pause
