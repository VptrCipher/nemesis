@echo off
cd /d "%~dp0.."
call npm run build || exit /b 1
.pack\Scripts\pyinstaller --clean --noconfirm --onedir --distpath native/dist --name nemesis_intel --collect-all openvino --add-data "dist;dist" --add-data "native/*.xml;native" --add-data "native/*.bin;native" native/server.py || exit /b 1
.pack\Scripts\python native/notices.py || exit /b 1
powershell -NoProfile -Command "Compress-Archive -Path native/dist/nemesis_intel -DestinationPath NEMESIS-3D-Windows.zip -Force"
