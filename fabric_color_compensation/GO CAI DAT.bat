@echo off
setlocal
set "DST=%APPDATA%\Adobe\CEP\extensions\com.bumau.panel"
if exist "%DST%" rmdir /S /Q "%DST%"
echo Da go app Bu mau vai.
echo.
choice /C CK /M "Tat luon che do chay app chua ky? Neu ban dung app Adobe chua ky khac thi chon K. C=Tat, K=Giu"
if errorlevel 2 goto end
for %%V in (10 11 12) do reg delete "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /f >nul 2>nul
echo Da tat.
:end
pause
