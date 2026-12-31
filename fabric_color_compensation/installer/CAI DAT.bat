@echo off
setlocal
set "SRC=%~dp0com.bumau4.panel"
set "DST=%APPDATA%\Adobe\CEP\extensions\com.bumau4.panel"
if not exist "%SRC%\CSXS\manifest.xml" (
  echo Hay GIAI NEN toan bo file zip truoc, roi chay lai CAI DAT.bat
  pause
  exit /b 1
)
echo App nay chua co chu ky so, nen bo cai se bat che do cho phep
echo Illustrator va cac app Adobe khac chay bang cong cu chua ky (PlayerDebugMode, CSXS 10, 11, 12).
echo Chi ap dung cho tai khoan Windows cua ban.
echo.
tasklist /FI "IMAGENAME eq Illustrator.exe" 2>nul | find /I "Illustrator.exe" >nul
if not errorlevel 1 (
  echo Illustrator dang mo. Hay luu file, tat han Illustrator roi chay lai CAI DAT.bat
  pause
  exit /b 1
)
choice /C CK /M "Bam C de cai, K de huy"
if errorlevel 2 exit /b 0
if exist "%DST%" rmdir /S /Q "%DST%"
xcopy "%SRC%" "%DST%" /E /I /Y /Q
if errorlevel 1 (
  echo CAI DAT LOI: khong chep duoc file.
  pause
  exit /b 1
)
for %%V in (10 11 12) do reg add "HKCU\Software\Adobe\CSXS.%%V" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul
echo.
echo Da cai xong, ban {{version}}. Ban 3.5 (neu co) van con nguyen. Hay mo Illustrator (2021 tro len).
echo Mo app tai: Window - Extensions - Bu mau vai 4
pause
