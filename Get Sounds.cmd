@echo off
cd /d "%~dp0"
node tools\get-sounds.mjs
if errorlevel 1 echo Some downloads failed. You can add MP3 files to assets\audio manually.
node build.cjs
if errorlevel 1 goto done
python -X utf8 android\build.py
:done
pause
